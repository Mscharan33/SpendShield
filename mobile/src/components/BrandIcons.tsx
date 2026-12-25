import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { LinearGradient as ExpoLinearGradient } from 'expo-linear-gradient';

export function SpendShieldLogo({ size = 34 }: { size?: number }) {
  return (
    <ExpoLinearGradient
      colors={['#C65D35', '#9E4529']}
      style={[
        logoStyles.wrap,
        { width: size, height: size, borderRadius: Math.round(size * 0.34) },
      ]}
    >
      <Svg width={size * 0.72} height={size * 0.72} viewBox="0 0 28 28" fill="none">
        <Path
          d="M14 2.5L23 6.2V13.2C23 18.8 19.2 23.6 14 25.5C8.8 23.6 5 18.8 5 13.2V6.2L14 2.5Z"
          stroke="#FFF7ED"
          strokeWidth={1.6}
          strokeOpacity={0.9}
        />
        <Circle cx={14} cy={9.2} r={1.4} fill="#F2CA74" />
        <Rect x={10.8} y={11.4} width={6.4} height={1.5} rx={0.75} fill="#FFF7ED" />
        <Path
          d="M11.2 13C9.2 14 8.5 16 8.8 17.8C9.1 19.4 10.6 20.6 12.6 20.8H15.4C17.4 20.6 18.9 19.4 19.2 17.8C19.5 16 18.8 14 16.8 13H11.2Z"
          fill="#FFF7ED"
        />
        <Path
          d="M9.6 16.6L11.8 17.8L14 16.6L16.2 17.8L18.4 16.6"
          stroke="#C65D35"
          strokeWidth={1.1}
          strokeLinecap="round"
        />
      </Svg>
    </ExpoLinearGradient>
  );
}

const logoStyles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export function GullakIcon({
  size = 28,
  color = '#FFF7ED',
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <Circle cx={16} cy={5.5} r={2.8} fill="#F2CA74" stroke={color} strokeWidth={1} />
      <Path
        d="M11 11.2C11 9.8 13.2 9 16 9C18.8 9 21 9.8 21 11.2"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
      <Rect x={10} y={10.8} width={12} height={2.6} rx={1.3} fill={color} />
      <Rect x={13.2} y={11.6} width={5.6} height={1} rx={0.5} fill="#9E4529" />
      <Path
        d="M11.2 13.4C7.8 15 6 18.2 6.5 21.8C7 25.3 9.7 27.6 13.4 28H18.6C22.3 27.6 25 25.3 25.5 21.8C26 18.2 24.2 15 20.8 13.4H11.2Z"
        fill={color}
      />
      <Path
        d="M7.7 19.6L10.3 21.6L13 19.6L16 21.6L19 19.6L21.7 21.6L24.3 19.6"
        stroke="#C65D35"
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={10.3} cy={18.2} r={0.8} fill="#D8A64E" />
      <Circle cx={16} cy={18.2} r={0.8} fill="#D8A64E" />
      <Circle cx={21.7} cy={18.2} r={0.8} fill="#D8A64E" />
    </Svg>
  );
}

export function GoldCoinIcon({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
      <Defs>
        <LinearGradient id="coinGrad" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <Stop stopColor="#F5D582" />
          <Stop offset="0.55" stopColor="#D8A64E" />
          <Stop offset="1" stopColor="#B8842E" />
        </LinearGradient>
      </Defs>
      <Circle cx={18} cy={18} r={16} fill="url(#coinGrad)" stroke="#A77A28" strokeWidth={1.5} />
      <Circle cx={18} cy={18} r={12} stroke="#FFF4D2" strokeWidth={1} strokeDasharray="2 2" />
      <SvgText
        x={18}
        y={23}
        textAnchor="middle"
        fill="#6B4B12"
        fontSize={15}
        fontWeight="700"
      >
        ₹
      </SvgText>
    </Svg>
  );
}
