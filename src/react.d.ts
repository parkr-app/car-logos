import type { ReactElement, SVGProps } from 'react';
import type { ColorLogo, MonoLogo } from './types.js';

type BaseProps = Omit<SVGProps<SVGSVGElement>, 'children' | 'dangerouslySetInnerHTML'> & {
  size?: number | string;
  title?: string;
};

export type CarLogoProps = BaseProps &
  ({ logo: ColorLogo; variant?: 'color' } | { logo: MonoLogo; variant: 'mono' });

export declare function CarLogo(props: CarLogoProps): ReactElement;
