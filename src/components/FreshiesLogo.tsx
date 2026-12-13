import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** The Freshies mark: a mountain line and one snowflake on a white tile.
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
      <Circle cx="46" cy="16" r="4" fill="#7C3AED" />
    </Svg>
  );
}
