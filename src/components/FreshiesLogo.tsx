import Svg, { Path, Rect } from 'react-native-svg';

/** The Freshies mark: a mountain line and a small snowflake on a white tile.
 * Source art: assets/logo.svg (keep the two in step). */
export function FreshiesLogo({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityLabel="Freshies logo">
      <Rect x="0.5" y="0.5" width="63" height="63" rx="15" fill="#fff" stroke="#E4E7EC" />
      <Path
        d="M12 45 L26 23 L34 35 L40 28 L52 45"
        fill="none"
        stroke="#3B82F6"
        strokeWidth={5.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Snowflake: three crossing arms, each with a small V branch near both tips. */}
      <Path
        d="M46.0 9.0 L46.0 24.0 M52.5 12.8 L39.5 20.2 M52.5 20.2 L39.5 12.8 M46.0 21.0 L44.3 22.7 M46.0 21.0 L47.7 22.7 M42.1 18.8 L39.8 18.1 M42.1 18.8 L41.5 21.1 M42.1 14.2 L41.5 11.9 M42.1 14.2 L39.8 14.9 M46.0 12.0 L47.7 10.3 M46.0 12.0 L44.3 10.3 M49.9 14.2 L52.2 14.9 M49.9 14.2 L50.5 11.9 M49.9 18.8 L50.5 21.1 M49.9 18.8 L52.2 18.1"
        fill="none"
        stroke="#7C3AED"
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}
