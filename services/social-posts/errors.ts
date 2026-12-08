export class SocialPostNotFoundError extends Error {}
export class PlatformNotConnectedError extends Error {}
export class MediaNotFoundError extends Error {}
export class PostAlreadyPublishedError extends Error {}
// The requested time is malformed or outside the allowed window; the user can pick another.
export class ScheduleTimeError extends Error {}
