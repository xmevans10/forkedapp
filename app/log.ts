/**
 * Console wrapper for production log suppression
 * 
 * In production (__DEV__ === false), this disables console.log, console.info, and console.warn
 * but keeps console.error for critical debugging.
 * 
 * Dead-code strip: Modern bundlers will remove the branches that are never taken
 * at compile time when __DEV__ is a constant.
 */

declare const __DEV__: boolean;

const noop = () => {};

export const Console =
  __DEV__ === true
    ? {
        log: console.log.bind(console),
        info: console.info.bind(console),
        warn: console.warn.bind(console),
        error: console.error.bind(console),
        debug: console.debug.bind(console),
      }
    : {
        log: noop,
        info: noop,
        warn: noop,
        error: console.error.bind(console),
        debug: noop,
      };

// Default export for expo-router (this file is not meant to be a route)
export default function LogRoute() {
  return null;
}

