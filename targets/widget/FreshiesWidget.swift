// Home screen widget: the resort with the most snow.
//   Mornings (5 AM-2 PM):  most snow last night, the same weighted estimate as the app.
//   Otherwise:             most forecast snow for the next ski day (tomorrow after 2 PM,
//                          today after midnight).
// It fetches widget.json, which the hourly GitHub workflow publishes
// (scripts/widget-summary.ts), so it stays current without the app being opened.

import SwiftUI
import WidgetKit

// MARK: - Data

struct Pick: Codable, Hashable {
  let id: String
  let name: String
  let inches: Double
}

struct DayPicks: Codable {
  let date: String
  let top: [Pick]
}

struct Summary: Codable {
  let generated: Double
  let overnight: DayPicks
  let forecast: [DayPicks]
}

enum Source {
  static let url = URL(string: "https://raw.githubusercontent.com/adzarrini/freshies/data/widget.json")!
  static let cacheKey = "summary"

  static func fetch() async -> Summary? {
    var request = URLRequest(url: url)
    request.cachePolicy = .reloadIgnoringLocalCacheData
    request.timeoutInterval = 15
    if let (data, response) = try? await URLSession.shared.data(for: request),
       (response as? HTTPURLResponse)?.statusCode == 200,
       let summary = try? JSONDecoder().decode(Summary.self, from: data) {
      UserDefaults.standard.set(data, forKey: cacheKey)
      return summary
    }
    // Offline: the last one that loaded.
    if let data = UserDefaults.standard.data(forKey: cacheKey) {
      return try? JSONDecoder().decode(Summary.self, from: data)
    }
    return nil
  }
}

// MARK: - What to show when

/// The resorts are all in Colorado, so the switch times follow Denver's clock.
let denver: Calendar = {
  var c = Calendar(identifier: .gregorian)
  c.timeZone = TimeZone(identifier: "America/Denver")!
  return c
}()

let MORNING_START = 5
let MORNING_END = 14

enum Mode {
  case overnight
  case forecast(dayLabel: String)
}

struct Display {
  let mode: Mode
  let picks: [Pick]
}

func dateKey(_ date: Date) -> String {
  let c = denver.dateComponents([.year, .month, .day], from: date)
  return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
}

func display(_ s: Summary?, at date: Date) -> Display? {
  guard let s else { return nil }
  let hour = denver.component(.hour, from: date)
  let today = dateKey(date)
  if hour >= MORNING_START && hour < MORNING_END && s.overnight.date == today {
    return Display(mode: .overnight, picks: s.overnight.top)
  }
  // After 2 PM the next ski day is tomorrow; after midnight it's today.
  let target = hour >= MORNING_END ? denver.date(byAdding: .day, value: 1, to: date)! : date
  let key = dateKey(target)
  guard let day = s.forecast.first(where: { $0.date == key }) else { return nil }
  return Display(mode: .forecast(dayLabel: key == today ? "Today" : "Tomorrow"), picks: day.top)
}

/// The next time the widget should switch between morning and evening, after `date`.
func nextSwitch(after date: Date) -> Date {
  let candidates = [MORNING_START, MORNING_END].flatMap { hour in
    [0, 1].compactMap { dayOffset -> Date? in
      let day = denver.date(byAdding: .day, value: dayOffset, to: date)!
      return denver.date(bySettingHour: hour, minute: 0, second: 0, of: day)
    }
  }
  return candidates.filter { $0 > date }.min()!
}

// MARK: - Timeline

struct Entry: TimelineEntry {
  let date: Date
  let summary: Summary?
}

struct Provider: TimelineProvider {
  static let sample = Summary(
    generated: Date().timeIntervalSince1970,
    overnight: DayPicks(date: dateKey(Date()), top: [
      Pick(id: "winter-park", name: "Winter Park", inches: 6),
      Pick(id: "vail", name: "Vail", inches: 4.5),
      Pick(id: "arapahoe-basin", name: "Arapahoe Basin", inches: 3),
    ]),
    forecast: [0, 1].map { offset in
      DayPicks(date: dateKey(denver.date(byAdding: .day, value: offset, to: Date())!), top: [
        Pick(id: "breckenridge", name: "Breckenridge", inches: 8),
        Pick(id: "keystone", name: "Keystone", inches: 7.5),
        Pick(id: "copper", name: "Copper Mountain", inches: 5),
      ])
    }
  )

  func placeholder(in context: Context) -> Entry {
    Entry(date: Date(), summary: Self.sample)
  }

  func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
    if context.isPreview {
      completion(Entry(date: Date(), summary: Self.sample))
      return
    }
    Task { completion(Entry(date: Date(), summary: await Source.fetch())) }
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
    Task {
      let summary = await Source.fetch()
      let now = Date()
      // One entry now and one at the next morning/evening switch, so the switch happens on
      // time even if iOS delays the next refresh. Ask for fresh data in 30 minutes; the
      // workflow publishes hourly.
      let entries = [Entry(date: now, summary: summary), Entry(date: nextSwitch(after: now), summary: summary)]
      completion(Timeline(entries: entries, policy: .after(now.addingTimeInterval(30 * 60))))
    }
  }
}

// MARK: - View

func inches(_ v: Double) -> String {
  if v < 0.05 { return "0″" }
  if v < 10 {
    let s = String(format: "%.1f", v)
    return (s.hasSuffix(".0") ? String(s.dropLast(2)) : s) + "″"
  }
  return "\(Int(v.rounded()))″"
}

struct FreshiesWidgetView: View {
  let entry: Entry
  @Environment(\.widgetFamily) var family

  var body: some View {
    if let d = display(entry.summary, at: entry.date), let top = d.picks.first {
      Group {
        switch family {
        case .accessoryRectangular: lockRectangular(d, top)
        case .accessoryInline: lockInline(d, top)
        default: content(d, top)
        }
      }
      .widgetURL(URL(string: "freshies://resort/\(top.id)"))
    } else if family == .accessoryInline {
      Label("Freshies: no data yet", systemImage: "snowflake")
    } else if family == .accessoryRectangular {
      Label("No snow data yet", systemImage: "snowflake").font(.caption)
    } else {
      VStack(spacing: 6) {
        Label("Freshies", systemImage: "snowflake").font(.headline)
        Text("Couldn't load the snow numbers yet.").font(.caption).foregroundStyle(.secondary)
      }
    }
  }

  /// "Last night" or "Tomorrow" / "Today", for the lock screen's small labels.
  func shortTitle(_ d: Display) -> String {
    switch d.mode {
    case .overnight: return "Last night"
    case .forecast(let day): return day
    }
  }

  /// When the data is more than 3 hours old (the hourly update stalled), the time it's from, e.g. "7 PM".
  func staleTime() -> String? {
    guard let generated = entry.summary?.generated else { return nil }
    let from = Date(timeIntervalSince1970: generated)
    guard entry.date.timeIntervalSince(from) > 3 * 3600 else { return nil }
    let f = DateFormatter()
    f.calendar = denver
    f.timeZone = denver.timeZone
    f.dateFormat = denver.isDate(from, inSameDayAs: entry.date) ? "h a" : "EEE h a"
    return f.string(from: from)
  }

  /// Lock screen, under the clock, laid out like Apple's own: a small label, the top resort large
  /// and bold, then its snow smaller and grey. The system draws lock screen widgets in one tint, so
  /// the emphasis comes from size, weight and the secondary style rather than color.
  func lockRectangular(_ d: Display, _ top: Pick) -> some View {
    let isOvernight: Bool = { if case .overnight = d.mode { return true }; return false }()
    var detail = inches(top.inches) + (isOvernight ? " new snow" : " expected")
    if let stale = staleTime() { detail += " · as of \(stale)" }
    return VStack(alignment: .leading, spacing: 1) {
      Label(shortTitle(d), systemImage: isOvernight ? "moon.stars.fill" : "cloud.snow.fill")
        .font(.caption2.weight(.semibold))
        .foregroundStyle(.secondary)
        .widgetAccentable()
      Text(top.name)
        .font(.system(.title3, design: .rounded).weight(.bold))
        .lineLimit(1)
        .minimumScaleFactor(0.6)
      Text(detail)
        .font(.subheadline)
        .foregroundStyle(.secondary)
        .monospacedDigit()
        .lineLimit(1)
        .minimumScaleFactor(0.8)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }

  /// Lock screen, the one line above the clock.
  func lockInline(_ d: Display, _ top: Pick) -> some View {
    Label("\(top.name) \(inches(top.inches))", systemImage: "snowflake")
  }

  func content(_ d: Display, _ top: Pick) -> some View {
    let isOvernight: Bool = { if case .overnight = d.mode { return true }; return false }()
    let accent = Color(isOvernight ? "past" : "forecast")
    let title: String = {
      switch d.mode {
      case .overnight: return "Most snow last night"
      case .forecast(let day): return "Most snow forecast \(day.lowercased())"
      }
    }()

    return VStack(alignment: .leading, spacing: 0) {
      HStack(spacing: 5) {
        Image(systemName: isOvernight ? "moon.stars.fill" : "cloud.snow.fill")
          .foregroundStyle(accent)
        Text(title)
          .foregroundStyle(.secondary)
        Spacer()
        Image(systemName: "snowflake").foregroundStyle(accent.opacity(0.7))
      }
      .font(.caption.weight(.semibold))

      Spacer(minLength: 4)

      HStack(alignment: .firstTextBaseline) {
        Text(top.name)
          .font(.title2.weight(.bold))
          .lineLimit(1)
          .minimumScaleFactor(0.7)
        Spacer(minLength: 8)
        Text(inches(top.inches))
          .font(.system(size: 34, weight: .heavy, design: .rounded))
          .foregroundStyle(accent)
          .monospacedDigit()
      }

      Spacer(minLength: 4)

      HStack(spacing: 14) {
        ForEach(Array(d.picks.dropFirst().enumerated()), id: \.offset) { i, p in
          HStack(spacing: 4) {
            Text("\(i + 2)").foregroundStyle(.tertiary)
            Text(p.name).lineLimit(1)
            Text(inches(p.inches)).foregroundStyle(accent).monospacedDigit()
          }
        }
        Spacer(minLength: 0)
      }
      .font(.caption.weight(.medium))
    }
  }
}

struct FreshiesWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "FreshiesWidget", provider: Provider()) { entry in
      FreshiesWidgetView(entry: entry)
        .containerBackground(.background, for: .widget)
    }
    .configurationDisplayName("Freshies")
    .description("I-70 & Winter Park. Mornings: the most snow last night. Evenings: the most snow forecast for the next ski day.")
    // Home screen (wide), and the lock screen: under the clock, and the line above it.
    .supportedFamilies([.systemMedium, .accessoryRectangular, .accessoryInline])
  }
}

// MARK: - Previews
// Open this file in Xcode and show the canvas (Editor → Canvas, or ⌥⌘↩) to see the widget with the
// sample data above. Each preview has two entries: morning (last night's snow) and evening (tomorrow's
// forecast); switch between them with the timeline at the bottom of the canvas.

private func todayAt(_ hour: Int) -> Date {
  denver.date(bySettingHour: hour, minute: 0, second: 0, of: Date())!
}

#Preview("Home screen", as: .systemMedium) {
  FreshiesWidget()
} timeline: {
  Entry(date: todayAt(8), summary: Provider.sample)
  Entry(date: todayAt(19), summary: Provider.sample)
  Entry(date: todayAt(19), summary: nil)
}

#Preview("Lock screen", as: .accessoryRectangular) {
  FreshiesWidget()
} timeline: {
  Entry(date: todayAt(8), summary: Provider.sample)
  Entry(date: todayAt(19), summary: Provider.sample)
  // The hourly update stalled: the data is from 7 PM the day before.
  Entry(date: todayAt(8), summary: Summary(
    generated: denver.date(byAdding: .hour, value: -13, to: todayAt(8))!.timeIntervalSince1970,
    overnight: Provider.sample.overnight, forecast: Provider.sample.forecast))
}

#Preview("Lock screen, one line", as: .accessoryInline) {
  FreshiesWidget()
} timeline: {
  Entry(date: todayAt(8), summary: Provider.sample)
  Entry(date: todayAt(19), summary: Provider.sample)
}
