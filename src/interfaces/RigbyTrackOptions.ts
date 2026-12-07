/** Options of {@link Rigby.setAnimation} and {@link Rigby.addAnimation}. */
export default interface RigbyTrackOptions {
    /** The track to play the animation on. */
    trackIndex?: number;
    /** Whether the animation loops until another one replaces it. */
    loop?: boolean;
    /** Crossfade in seconds from the previous animation on the track. */
    mix?: number;
    /**
     * If true, the animation is stopped when the player continues to the next step.
     * @default true
     */
    completeOnContinue?: boolean;
}
