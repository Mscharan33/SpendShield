import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

/** App mark: a white gullak (clay savings pot) with a gold coin, on cobalt blue. */
export function SpendShieldLogo({ size = 34 }: { size?: number }) {
  return (
    <View
      style={[
        logoStyles.wrap,
        { width: size, height: size, borderRadius: Math.round(size * 0.28), backgroundColor: '#2F5BEA' },
      ]}
    >
      <Svg width={size * 0.86} height={size * 0.86} viewBox="9 6 102 102" fill="none">
        <Circle cx={60} cy={62} r={50} fill="#4673EE" />
        <Path d="M46 48H74C90 55 96 69 93 83C90 97 78 104 66 105H54C42 104 30 97 27 83C24 69 30 55 46 48Z" fill="#FFFFFF" />
        <Path d="M46 48H55C42 57 36 70 38 85C39.5 94 44 100 51 104C39 102 29 95 27 83C24 69 30 55 46 48Z" fill="#E6ECFE" />
        <Path d="M30 75C44 82 76 82 90 75" stroke="#B7C7F8" strokeWidth={3} strokeLinecap="round" />
        <Path d="M32 88C46 94 74 94 88 88" stroke="#CCD8FA" strokeWidth={2} strokeLinecap="round" />
        <Path d="M44 36C44 31 50 28 60 28C70 28 76 31 76 36V42H44V36Z" fill="#142B85" />
        <Rect x={40} y={39} width={40} height={9} rx={4.5} fill="#0F2272" />
        <Rect x={52} y={42} width={16} height={3} rx={1.5} fill="#050E36" />
        <Circle cx={60} cy={18} r={9} fill="#F5A524" stroke="#C98100" strokeWidth={1.6} />
        <Circle cx={60} cy={18} r={5.4} stroke="#FFD580" strokeWidth={1.3} />
      </Svg>
    </View>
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
  color = '#F2F5FF',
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
      <Rect x={13.2} y={11.6} width={5.6} height={1} rx={0.5} fill="#1E3FB8" />
      <Path
        d="M11.2 13.4C7.8 15 6 18.2 6.5 21.8C7 25.3 9.7 27.6 13.4 28H18.6C22.3 27.6 25 25.3 25.5 21.8C26 18.2 24.2 15 20.8 13.4H11.2Z"
        fill={color}
      />
      <Path
        d="M7.7 19.6L10.3 21.6L13 19.6L16 21.6L19 19.6L21.7 21.6L24.3 19.6"
        stroke="#2F5BEA"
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

/** Flat illustration of a gullak (clay savings pot) with a coin dropping in. */
export function GullakArt({ size = 120, coin = true }: { size?: number; coin?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
      <Circle cx={60} cy={62} r={50} fill="#E4EAFE" />
      <Path d="M44 36C44 31 50 28 60 28C70 28 76 31 76 36V42H44V36Z" fill="#1E3FB8" />
      <Rect x={40} y={39} width={40} height={9} rx={4.5} fill="#142B85" />
      <Path
        d="M46 48H74C90 55 96 69 93 83C90 97 78 104 66 105H54C42 104 30 97 27 83C24 69 30 55 46 48Z"
        fill="#2F5BEA"
      />
      <Path
        d="M46 48H55C42 57 36 70 38 85C39.500 94 44 100 51 104C39 102 29 95 27 83C24 69 30 55 46 48Z"
        fill="#4A72F0"
        opacity={0.75}
      />
      <Path d="M30 75C44 82 76 82 90 75" stroke="#F2F5FF" strokeWidth={3} strokeLinecap="round" />
      <Path d="M32 88C46 94 74 94 88 88" stroke="#F2F5FF" strokeWidth={2} strokeLinecap="round" opacity={0.6} />
      <Rect x={52} y={42} width={16} height={3} rx={1.5} fill="#0B1B5C" />
      {coin && <Circle cx={60} cy={18} r={9} fill="#F5A524" stroke="#C98100" strokeWidth={1.5} />}
      {coin && <Path
        d="M56.200 14.800H63.800M56.200 17.400H63.800M56.200 14.800H58C60.800 14.800 60.800 19.800 58 19.800H56.200L61 23"
        stroke="#7A4A00"
        strokeWidth={1.3}
        strokeLinecap="round"
        strokeLinejoin="round"
        transform="translate(0 -1.500)"
      />}
    </Svg>
  );
}
