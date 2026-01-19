// ============================================================================
// CHROME DINO AI - WebView Injectable Version
// ============================================================================
// Extracted from: https://github.com/dellink/aidino
// Optimized for: Android WebView injection
// Performance: Designed to exceed score 100+ (original caps ~77)
// ============================================================================

(function () {
    'use strict';

    // =========================== CONFIGURATION ===========================

    // Enable/disable AI at runtime (accessible from Android)
    window.aidinoEnabled = true;

    // Jump cooldown in milliseconds (prevents spam)
    const JUMP_COOLDOWN = 300;

    // Time-to-collision threshold in milliseconds
    // Lower = more aggressive, Higher = more conservative
    const REACTION_TIME_MS = 200;

    // Duck duration for pterodactyls (in ms)
    const DUCK_DURATION = 500;

    // =========================== STATE VARIABLES ===========================

    let lastJumpTime = 0;
    let isDucking = false;
    let animationFrameId = null;

    // =========================== HELPER FUNCTIONS ===========================

    /**
     * Triggers a jump by dispatching a spacebar keydown event
     */
    function triggerJump() {
        const now = Date.now();

        // Enforce cooldown to prevent jump spam
        if (now - lastJumpTime < JUMP_COOLDOWN) {
            return;
        }

        // Release duck if currently ducking
        if (isDucking) {
            releaseDuck();
        }

        // Dispatch keyboard event (Space = 32)
        document.dispatchEvent(
            new KeyboardEvent('keydown', { keyCode: 32 })
        );

        lastJumpTime = now;
    }

    /**
     * Triggers duck by holding down arrow key
     */
    function triggerDuck() {
        if (isDucking) return;

        document.dispatchEvent(
            new KeyboardEvent('keydown', { keyCode: 40 }) // ArrowDown
        );

        isDucking = true;

        // Auto-release duck after duration
        setTimeout(() => {
            releaseDuck();
        }, DUCK_DURATION);
    }

    /**
     * Releases duck (arrow up keyup event)
     */
    function releaseDuck() {
        if (!isDucking) return;

        document.dispatchEvent(
            new KeyboardEvent('keyup', { keyCode: 40 }) // ArrowDown
        );

        isDucking = false;
    }

    /**
     * Calculates time until collision with obstacle
     * @param {Object} obstacle - The obstacle object
     * @param {number} currentSpeed - Current game speed
     * @returns {number} Time to collision in milliseconds
     */
    function getTimeToCollision(obstacle, currentSpeed) {
        // Distance in pixels
        const distance = obstacle.xPos;

        // Speed is in pixels per frame (60 FPS assumed)
        // Convert to pixels per millisecond: speed * 60 / 1000 = speed * 0.06
        const speedPerMs = currentSpeed * 0.06;

        // Time = Distance / Speed
        return distance / speedPerMs;
    }

    /**
     * Checks if we should react to this obstacle
     * @param {Object} obstacle - The obstacle object
     * @param {number} currentSpeed - Current game speed
     * @returns {boolean} True if we should react
     */
    function shouldReact(obstacle, currentSpeed) {
        if (!obstacle) return false;

        const timeToCollision = getTimeToCollision(obstacle, currentSpeed);

        // React when time-to-collision is within threshold
        return timeToCollision <= REACTION_TIME_MS;
    }

    // =========================== MAIN AI LOOP ===========================

    /**
     * Main AI decision-making function
     * Runs every frame via requestAnimationFrame
     */
    function aiLoop() {
        // Check if AI is enabled
        if (!window.aidinoEnabled) {
            animationFrameId = requestAnimationFrame(aiLoop);
            return;
        }

        // Safety: Check if Runner instance exists
        if (typeof Runner === 'undefined' || !Runner.instance_) {
            animationFrameId = requestAnimationFrame(aiLoop);
            return;
        }

        const runner = Runner.instance_;

        // Safety: Stop AI if game is over
        // Safety: Stop AI if game is over, but trigger auto-restart
        if (runner.crashed) {
            if (!window.restartPending) {
                window.restartPending = true;
                setTimeout(function () {
                    // Check if restart method exists
                    if (runner.restart) {
                        runner.restart();
                    } else if (Runner.instance_.restart) {
                        Runner.instance_.restart();
                    } else {
                        triggerJump(); // Fallback
                    }
                    window.restartPending = false;
                }, 2000); // 2s delay (time for "Rosa" or just auto-loop)
            }
            releaseDuck(); // Ensure duck is released
            animationFrameId = requestAnimationFrame(aiLoop);
            return;
        }

        // Safety: Check if game is playing
        if (!runner.playing) {
            // Auto-start if waiting on start screen
            if (!window.restartPending) {
                triggerJump();
            }
            animationFrameId = requestAnimationFrame(aiLoop);
            return;
        }

        // Get next obstacle (first in array is closest)
        const obstacle = runner.horizon.obstacles[0];

        // Get current game speed
        // NOTE: Runner.instance_.currentSpeed is the ground truth
        const currentSpeed = runner.currentSpeed;

        // If no obstacle, release duck and continue
        if (!obstacle) {
            releaseDuck();
            animationFrameId = requestAnimationFrame(aiLoop);
            return;
        }

        // Check if we should react to this obstacle
        if (shouldReact(obstacle, currentSpeed)) {

            // Get obstacle type
            const obstacleType = obstacle.typeConfig && obstacle.typeConfig.type;

            // Decision logic based on obstacle type
            if (obstacleType === 'PTERODACTYL') {
                // Pterodactyls can be at different heights
                // If flying low (yPos < 100), duck instead of jump
                if (obstacle.yPos < 100) {
                    triggerDuck();
                } else {
                    // If flying high, jump over it
                    triggerJump();
                }
            } else {
                // For cacti and other ground obstacles, jump
                // Release duck first to ensure clean jump
                releaseDuck();
                triggerJump();
            }
        }

        // Schedule next frame
        animationFrameId = requestAnimationFrame(aiLoop);
    }

    // =========================== INITIALIZE ===========================

    /**
     * Starts the AI
     */
    function startAI() {
        // Prevent multiple instances
        if (animationFrameId !== null) {
            console.warn('[Aidino] AI already running');
            return;
        }

        console.log('[Aidino] AI started');
        animationFrameId = requestAnimationFrame(aiLoop);
    }
    /**
     * Stops the AI completely
     */
    function stopAI() {
        if (animationFrameId !== null) {
            cancelAnimationFrame(animationFrameId);
            animationFrameId = null;
        }
        releaseDuck();
        console.log('[Aidino] AI stopped');
    }

    // Expose stop function globally for Android control
    window.aidinoStop = stopAI;

    // Auto-start AI when injected
    startAI();

    console.log('[Aidino] AI injected successfully. Use window.aidinoEnabled to pause/resume.');

})();