import type RigbyTrackOptions from "@/interfaces/RigbyTrackOptions";
import type { TimingOptions } from "@drincs/pixi-vn/animejs";

/** Options of one entry of {@link Rigby.playSequence}. All times are in seconds. */
export default interface RigbySequenceOptions extends Pick<RigbyTrackOptions, "loop" | "mix"> {
    /** How long this entry plays, in seconds. Defaults to the animation length. */
    duration?: number;
    /** Delay in seconds before the animation starts. */
    delay?: number;
}

/**
 * Serializable options of a whole {@link Rigby.playSequence}: the timing of the sequence (`loop`,
 * `loopDelay`, `delay`, `duration`, `alternate`, `playbackRate`, ...; times in seconds) plus the track
 * options. A sequence has no ease of its own and always starts immediately.
 */
export interface RigbySequencePlaybackOptions
    extends Omit<TimingOptions, "ease" | "spring" | "autoplay">,
        Pick<RigbyTrackOptions, "trackIndex" | "completeOnContinue"> {}
