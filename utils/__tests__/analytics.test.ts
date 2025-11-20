import { RecipeAnalytics } from '../analytics';
import { logTelemetry } from '../telemetry';

// Mock logTelemetry
jest.mock('../telemetry', () => ({
    logTelemetry: jest.fn(),
}));

describe('RecipeAnalytics', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.useFakeTimers();
        RecipeAnalytics.clearImpressionTracking();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    describe('trackImpression', () => {
        it('should debounce impression tracking', () => {
            const event = {
                recipe_id: '123',
                recipe_title: 'Test Recipe',
                tab: 'foryou' as const,
                position: 0,
                timestamp: Date.now(),
            };

            // First call
            RecipeAnalytics.trackImpression(event);
            expect(logTelemetry).not.toHaveBeenCalled();

            // Fast forward less than debounce time
            jest.advanceTimersByTime(200);
            RecipeAnalytics.trackImpression(event);
            expect(logTelemetry).not.toHaveBeenCalled();

            // Fast forward past debounce time
            jest.advanceTimersByTime(500);
            expect(logTelemetry).toHaveBeenCalledWith('recipe_impression', expect.objectContaining({
                recipe_id: '123',
                tab: 'foryou',
            }));
        });

        it('should not track duplicate impressions for same session', () => {
            const event = {
                recipe_id: '123',
                recipe_title: 'Test Recipe',
                tab: 'foryou' as const,
                position: 0,
                timestamp: Date.now(),
            };

            RecipeAnalytics.trackImpression(event);
            jest.advanceTimersByTime(600);
            expect(logTelemetry).toHaveBeenCalledTimes(1);

            // Track again
            RecipeAnalytics.trackImpression(event);
            jest.advanceTimersByTime(600);
            expect(logTelemetry).toHaveBeenCalledTimes(1); // Still 1
        });
    });

    describe('dwell time tracking', () => {
        it('should track dwell time correctly', () => {
            const recipeId = '456';
            const stopTimer = RecipeAnalytics.startFeedCardTimer(recipeId, 'foryou', 1);

            // Simulate 2 seconds dwell
            jest.advanceTimersByTime(2000);

            stopTimer('scroll_past');

            expect(logTelemetry).toHaveBeenCalledWith('feed_dwell', expect.objectContaining({
                recipe_id: recipeId,
                dwell_time_ms: 2000,
                interaction: 'scroll_past',
            }));
        });
    });
});
