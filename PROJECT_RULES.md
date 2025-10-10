# Forked - Project-Specific Development Rules

## Core Development Protocol

### Rule 1: Incremental Verification (CRITICAL)
**Do not proceed to the next task until the current task is fully functional and verified in iOS simulator.**

- Every checkbox in `TECHNICAL_PLAN.md` must be tested before checking it off
- "Functional" means: builds without errors, runs without crashes, works as intended
- Test in iOS simulator after each task completion
- Document any issues or deviations in the plan

### Rule 2: No Dependency Skipping
- Follow the task order in `TECHNICAL_PLAN.md` strictly
- Do not skip tasks to "come back to later"
- If a task is blocked, stop and resolve the blocker before continuing
- Dependencies must be completed in sequence

### Rule 3: Immediate Testing Protocol
**Test immediately after implementing, not after multiple tasks.**

- After creating a component → render it in a test screen
- After adding a service function → call it and log results
- After connecting to database → verify data reads/writes
- After adding navigation → navigate and confirm it works

### Rule 4: Context Drift Prevention
**Stay focused on one task at a time.**

- Complete the current task fully before starting the next
- If you discover a bug or issue while working on a new task:
  - Finish the current task OR
  - If the bug blocks current task, fix it first, then continue
- Do not accumulate "TODO: fix later" items

### Rule 5: Checkpoint Testing
At major milestones (defined in `TECHNICAL_PLAN.md`), perform comprehensive testing:
- Test all features implemented up to that point
- Verify integration between features
- Test edge cases and error states
- Verify performance is acceptable

### Rule 6: Documentation as You Go
- Check off tasks in `TECHNICAL_PLAN.md` immediately after verification
- Add notes if implementation deviates from plan
- Update plan if requirements change
- Keep "Current Phase" and "Last Task Completed" up to date

### Rule 7: Quality Gates
Before checking off ANY task:
- [ ] Code compiles without TypeScript errors
- [ ] No linter warnings introduced
- [ ] Feature works in iOS simulator
- [ ] Error states handled
- [ ] Loading states added (if applicable)
- [ ] User feedback provided (success/error messages)

### Rule 8: Failure Recovery
If a task cannot be completed:
1. Document the blocker in `TECHNICAL_PLAN.md`
2. Stop development on that task
3. Ask for input or clarification
4. Do NOT create workarounds without approval
5. Do NOT skip to the next task

### Rule 9: Version Control Hygiene
- Commit after each completed task
- Use descriptive commit messages referencing the task
- Format: `feat: [Phase X.Y] Task description`
- Example: `feat: [Phase 4.4] Implement signup screen with validation`

### Rule 10: Performance Awareness
Monitor and maintain performance standards:
- Screen load time: < 3 seconds
- API response handling: < 10 seconds (with timeout)
- Smooth animations: 60 FPS target
- Memory usage: No memory leaks
- If performance degrades, stop and optimize before continuing

---

## Testing Standards

### Unit Testing
- Write tests for all utility functions
- Write tests for all Zustand stores
- Test edge cases and error conditions
- Maintain > 70% test coverage

### Integration Testing
- Test API service functions with mock data
- Test component integration with stores
- Test navigation flows

### Manual Testing (iOS Simulator)
- Test happy path (expected user flow)
- Test error paths (network errors, invalid input)
- Test edge cases (empty states, loading states)
- Test accessibility (screen reader, color contrast)

### Testing Frequency
- **After every task**: Quick smoke test
- **After every phase**: Comprehensive testing
- **At checkpoints**: Full regression testing

---

## Decision Making

### When to Ask for Help
- You encounter a blocker that prevents task completion
- Multiple approaches exist and impact is significant
- Requirements are ambiguous
- A task would take > 30 minutes to debug

### When to Proceed Independently
- Implementation approach is clear from the plan
- Following established patterns in the codebase
- Fixing obvious bugs or linter errors
- Standard CRUD operations

---

## Example: Good vs Bad Workflow

### ❌ Bad Workflow
```
1. Create 5 components at once
2. Wire up navigation for all screens
3. Connect all API services
4. Try to test everything
5. Discover multiple issues
6. Spend hours debugging interconnected problems
```

### ✅ Good Workflow
```
1. Create Button component
2. Test Button in test screen with all variants
3. Verify in iOS simulator
4. Check off task ✅
5. Create Input component
6. Test Input in test screen with validation
7. Verify in iOS simulator
8. Check off task ✅
9. Continue...
```

---

## Communication Protocol

### Progress Updates
- Update `TECHNICAL_PLAN.md` after each task
- Provide summary after each phase completion
- Report blockers immediately
- Share testing results at checkpoints

### Status Indicators in Plan
- ❌ Not started
- 🚧 In progress
- ✅ Completed and verified
- ⚠️ Blocked (with explanation)
- 🔄 Needs revision

---

## Anti-Patterns to Avoid

1. **"I'll fix it later"** → Fix issues immediately
2. **"It works on my machine"** → Test in iOS simulator every time
3. **"I'll test after I build more"** → Test after each task
4. **"Skip this, it's not critical"** → Follow the plan strictly
5. **"Workaround for now"** → Solve properly or ask for help
6. **"Assume it works"** → Verify everything explicitly

---

## Success Metrics

- All tasks completed in order
- No skipped tasks
- All features verified in iOS simulator
- No accumulated technical debt
- Clean, maintainable codebase
- Ready for production deployment

---

**Remember**: Going slow and steady wins the race. Building correctly the first time is faster than rebuilding.

