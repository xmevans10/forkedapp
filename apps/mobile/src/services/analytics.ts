export function initAnalytics() {
  // Intentionally no-op in the rebuild MVP.
  // (Avoids shipping extra SDK surface until the product is stable.)
}

export function identify(_userId: string, _properties?: Record<string, unknown>) {
  void _userId;
  void _properties;
}

export function track(_event: string, _properties?: Record<string, unknown>) {
  void _event;
  void _properties;
}

export function resetAnalytics() {
  // no-op
}
