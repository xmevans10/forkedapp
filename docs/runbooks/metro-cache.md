# Metro Cache Troubleshooting

When React Native throws errors pointing at old line numbers (e.g., missing functions you already removed), Metro is almost always serving cached JS. Clear the cache and restart before debugging:

```bash
rm -rf node_modules/.cache/metro
npx expo start --clear
```

Tips:
- On iOS simulator press `⌘+D`, choose **Reload** after the clear.
- If issues persist, quit all Metro/Expo CLI processes and repeat the command.
- Document the cache clear in QA notes when investigating runtime errors.
