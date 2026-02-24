# iOS Manual Test Checklist

Use this checklist while the Forked app runs in the iOS Simulator. The app has been built and installed; **tap the Forked app icon** to launch if it did not open automatically.

## Functional Flows

| Flow | Steps | Pass | Notes |
|------|-------|------|-------|
| App launch | Open app from cold start | ☐ | Splash → feed or onboarding, no crash |
| Auth (if not signed in) | Sign in / Sign up | ☐ | Success or graceful handling |
| Feed | Scroll feed, switch For You / Following | ☐ | Loads recipes, no blank/frozen screen |
| Recipe detail | Tap a recipe card | ☐ | Opens recipe, shows image + steps |
| Create recipe | Tap create tab, enter prompt, submit | ☐ | Generation starts or quota/error shown |
| Cookbook | Open cookbook tab | ☐ | Shows saved recipes or empty state |
| Profile | Open profile tab | ☐ | Shows user info or auth prompt |
| Navigation | Switch tabs repeatedly | ☐ | Tabs switch without lag or crash |

## Performance Checks

- [ ] **Cold start**: Time from tap to usable feed (target: < 3s)
- [ ] **Feed scroll**: Smooth 60fps, images load progressively
- [ ] **Tab switching**: Instant or near-instant
- [ ] **Search / modals**: Open and close without jank

## Error Handling

- [ ] Turn off network mid-flow: app should show retry/offline state, not white screen
- [ ] Sign out / sign in: state clears correctly
