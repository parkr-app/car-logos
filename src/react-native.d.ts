import type { ReactElement } from 'react';
import type { SvgProps } from 'react-native-svg';
import type { ColorLogo, MonoLogo } from './types.js';

type BaseProps = Omit<SvgProps, 'children' | 'color'> & { size?: number | string; title?: string };

export type CarLogoProps = BaseProps &
  (
    | { logo: ColorLogo; variant?: 'color' }
    | { logo: MonoLogo; variant: 'mono'; color?: string }
  );

export declare function CarLogo(props: CarLogoProps): ReactElement;
