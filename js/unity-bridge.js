// Unity WebGL Bridge for ALvVERSE
// This file handles communication between Unity games and the web/database

// Initialize Unity Game Data API
window.UnityGameAPI = {
    
    /**
     * Called by Unity when game level starts
     * @param {string} levelId - Level identifier (e.g., "level_1")
     * @param {string} sessionId - Unique session ID for this play
     */
    onLevelStart: function(levelId, sessionId) {
        console.log(`[Unity Bridge] Level started: ${levelId}, Session: ${sessionId}`);
        
        // Store session start time
        const startData = {
            levelId: levelId,
            sessionId: sessionId,
            startTime: new Date().toISOString(),
            userId: localStorage.getItem('userId')
        };
        
        sessionStorage.setItem('currentGameSession', JSON.stringify(startData));
        
        return JSON.stringify({ success: true, message: "Level started" });
    },
    
    /**
     * Called by Unity when game level is completed
     * @param {string} gameDataJson - JSON string with game completion data
     * Format: {
     *   levelId: "level_1",
     *   sessionId: "session_xyz",
     *   passed: true/false,
     *   score: 850,
     *   timeTaken: 120.5,
     *   totalQuestions: 10,
     *   wrongAnswers: 2,
     *   hintUsed: true,
     *   time3D: 60.5,
     *   time2D: 60.0,
     *   sceneRuns: 1
     * }
     */
    onLevelComplete: async function(gameDataJson) {
        console.log('[Unity Bridge] Level completed, data:', gameDataJson);
        
        try {
            const gameData = typeof gameDataJson === 'string' 
                ? JSON.parse(gameDataJson) 
                : gameDataJson;
            
            // Get session data
            const { data: { session } } = await supabase.auth.getSession();
            
            if (!session) {
                return JSON.stringify({
                    success: false,
                    error: 'User not authenticated'
                });
            }
            
            const userId = session.user.id;
            const now = new Date().toISOString();
            
            // Get session start data
            const sessionDataStr = sessionStorage.getItem('currentGameSession');
            const sessionData = sessionDataStr ? JSON.parse(sessionDataStr) : {};
            
            // Only save if game was passed
            if (gameData.passed) {
                // 1. Save score to scores table
                const { data: scoreData, error: scoreError } = await supabase
                    .from('scores')
                    .insert([{
                        user_id: userId,
                        level_id: gameData.levelId,
                        score: gameData.score || 0,
                        recorded_at: now
                    }])
                    .select();
                
                if (scoreError) {
                    console.error('[Unity Bridge] Error saving score:', scoreError);
                    throw scoreError;
                }
                
                // 2. Save telemetry data
                const { error: telemetryError } = await supabase
                    .from('telemetry_sessions')
                    .insert([{
                        user_id: userId,
                        session_id: gameData.sessionId || `session_${Date.now()}`,
                        level_id: gameData.levelId,
                        total_questions: gameData.totalQuestions || 0,
                        wrong_answers: gameData.wrongAnswers || 0,
                        scene_runs: gameData.sceneRuns || 1,
                        time_zone_3d: gameData.time3D || 0,
                        time_training_2d: gameData.time2D || 0,
                        timestamp_start: sessionData.startTime || now,
                        timestamp_end: now,
                        hint_used: gameData.hintUsed || false,
                        final_score: gameData.score || 0
                    }]);
                
                if (telemetryError) {
                    console.error('[Unity Bridge] Error saving telemetry:', telemetryError);
                }
                
                // 3. Mark level as completed in localStorage
                const levelNumber = parseInt(gameData.levelId.replace('level_', ''));
                localStorage.setItem(`level${levelNumber}Completed`, 'true');
                
                // 4. Clear session data
                sessionStorage.removeItem('currentGameSession');
                
                console.log('[Unity Bridge] Game data saved successfully');
                
                return JSON.stringify({
                    success: true,
                    message: 'Level completed and saved',
                    score: gameData.score,
                    canProceed: true
                });
                
            } else {
                // Game failed - save telemetry but not score
                const { error: telemetryError } = await supabase
                    .from('telemetry_sessions')
                    .insert([{
                        user_id: userId,
                        session_id: gameData.sessionId || `session_${Date.now()}`,
                        level_id: gameData.levelId,
                        total_questions: gameData.totalQuestions || 0,
                        wrong_answers: gameData.wrongAnswers || 0,
                        scene_runs: gameData.sceneRuns || 1,
                        time_zone_3d: gameData.time3D || 0,
                        time_training_2d: gameData.time2D || 0,
                        timestamp_start: sessionData.startTime || now,
                        timestamp_end: now,
                        hint_used: gameData.hintUsed || false,
                        final_score: 0  // Failed
                    }]);
                
                if (telemetryError) {
                    console.error('[Unity Bridge] Error saving telemetry:', telemetryError);
                }
                
                console.log('[Unity Bridge] Game failed - telemetry saved');
                
                return JSON.stringify({
                    success: true,
                    message: 'Level failed - try again',
                    score: 0,
                    canProceed: false
                });
            }
            
        } catch (error) {
            console.error('[Unity Bridge] Error processing game completion:', error);
            return JSON.stringify({
                success: false,
                error: error.message || 'Failed to save game data'
            });
        }
    },
    
    /**
     * Get user information for display in Unity
     */
    getUserInfo: function() {
        const username = localStorage.getItem('username') || 'Player';
        const email = localStorage.getItem('userEmail') || '';
        const userId = localStorage.getItem('userId') || '';
        
        return JSON.stringify({
            username: username,
            email: email,
            userId: userId
        });
    },
    
    /**
     * Check if user can play this level (one-time restriction)
     * @param {string} levelId - Level identifier
     */
    canPlayLevel: async function(levelId) {
        const levelNumber = parseInt(levelId.replace('level_', ''));
        const isCompleted = localStorage.getItem(`level${levelNumber}Completed`) === 'true';
        
        // Check if replay mode (all levels completed)
        const replayMode = localStorage.getItem('replayMode') === 'true';
        
        if (isCompleted && !replayMode) {
            return JSON.stringify({
                canPlay: false,
                reason: 'Level already completed. Complete all levels to unlock replay mode.'
            });
        }
        
        return JSON.stringify({
            canPlay: true,
            reason: replayMode ? 'Replay mode active' : 'First time play'
        });
    },
    
    /**
     * Return to level map
     */
    returnToMap: function() {
        localStorage.removeItem('replayMode');
        window.location.href = '/LevelMap/dist/index.html';
    }
};

// For backward compatibility
window.UnityGameData = {
    saveLevelCompletion: window.UnityGameAPI.onLevelComplete,
    getUserProgress: async function() {
        const { data: { session } } = await supabase.auth.getSession();
        
        if (!session) {
            return { completedLevels: [], highScores: {} };
        }
        
        const userId = session.user.id;
        
        try {
            const { data: scores, error } = await supabase
                .from('scores')
                .select('*')
                .eq('user_id', userId)
                .order('recorded_at', { ascending: false });
            
            if (error) throw error;
            
            const completedLevels = new Set();
            const highScores = {};
            
            scores.forEach(score => {
                completedLevels.add(score.level_id);
                
                if (!highScores[score.level_id] || score.score > highScores[score.level_id]) {
                    highScores[score.level_id] = score.score;
                }
            });
            
            return {
                completedLevels: Array.from(completedLevels),
                highScores: highScores,
                totalScore: Object.values(highScores).reduce((a, b) => a + b, 0)
            };
            
        } catch (error) {
            console.error('Error getting user progress:', error);
            return { completedLevels: [], highScores: {} };
        }
    }
};

console.log('[Unity Bridge] Initialized successfully');

