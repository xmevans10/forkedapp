import { Component, type ReactNode } from 'react';
import { Appearance, Pressable, StyleSheet, Text, View } from 'react-native';

import { captureException } from '@/services/sentry';
import { palette, radius, spacing, typography } from '@/ui/theme';

type Props = {
  children: ReactNode;
};

type State = {
  error: Error | null;
};

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: unknown) {
    const componentStack = (() => {
      if (typeof info !== 'object' || info === null) return undefined;
      const value = (info as { componentStack?: unknown }).componentStack;
      return typeof value === 'string' ? value : undefined;
    })();

    captureException(error, {
      scope: 'ui',
      op: 'ErrorBoundary',
      componentStack,
    });
  }

  private reset = () => {
    this.setState({ error: null });
  };

  render() {
    if (!this.state.error) return this.props.children;

    const scheme = Appearance.getColorScheme();
    const theme = scheme === 'dark' ? palette.dark : palette.light;

    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.borderLight }]}>
          <Text style={[styles.title, { color: theme.text }]}>Something went wrong</Text>
          <Text style={[styles.body, { color: theme.textSecondary }]}>
            Please try again. If this keeps happening, reinstalling the app can help while we investigate.
          </Text>

          {__DEV__ ? (
            <Text style={[styles.mono, { color: theme.textTertiary }]}>{this.state.error.message}</Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={this.reset}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: theme.brandPrimary },
              pressed ? styles.buttonPressed : null,
            ]}
          >
            <Text style={[styles.buttonText, { color: theme.onBrandPrimary }]}>Reload</Text>
          </Pressable>
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  title: {
    ...typography.h2,
  },
  body: {
    ...typography.body,
  },
  mono: {
    fontSize: 12,
    fontFamily: 'Menlo',
  },
  button: {
    marginTop: spacing.sm,
    paddingVertical: 12,
    borderRadius: radius.md,
    overflow: 'hidden',
    alignItems: 'center',
  },
  buttonPressed: {
    transform: [{ scale: 0.99 }],
  },
  buttonText: {
    fontWeight: '800',
  },
});
