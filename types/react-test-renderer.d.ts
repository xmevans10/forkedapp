declare module 'react-test-renderer' {
  import * as React from 'react';

  export type ActCallback = () => void | Promise<void>;

  export function act(callback: ActCallback): Promise<void> | void;

  export interface ReactTestRendererJSON {
    type: string;
    props: Record<string, any>;
    children: ReactTestRendererNode[];
  }

  export type ReactTestRendererNode = ReactTestRendererJSON | string | number | boolean | null | undefined;

  const ReactTestRenderer: {
    create: (...args: any[]) => any;
  };

  export default ReactTestRenderer;
}
