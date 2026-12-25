import { postEndpoint } from "./api";

/* General video player data (api/Video): a Video row per video, with its marks, sections and clips. The dance journal's
 * player uses the same endpoints. A photo/video kept as a media asset reaches its Video row through the asset
 * (GetVideosForMedia / EnsureVideoForMedia). Times are whole milliseconds. */

export async function getVideosForMedia(idMediaAssets) {
    return postEndpoint('Video', 'GetVideosForMedia', { idMediaAssets });
}

export async function ensureVideoForMedia(idMediaAsset) {
    return postEndpoint('Video', 'EnsureVideoForMedia', { idMediaAsset });
}

export async function getVideo(id) {
    return postEndpoint('Video', 'GetVideo', { id });
}

/** Creates the mark when its id is 0, otherwise updates it (tags and blurbs are ignored) */
export async function saveMark(mark) {
    return postEndpoint('Video', 'SaveMark', { mark });
}

/** Moves marks ([{ id, positionMs }]), e.g. when a section edge is dragged */
export async function saveMarkPositions(marks) {
    return postEndpoint('Video', 'SaveMarkPositions', { marks });
}

/** Deletes the mark and the sections that use it */
export async function deleteMark(id) {
    return postEndpoint('Video', 'DeleteMark', { id });
}

/** Creates the section when its id is 0, otherwise updates it. With idMarkIn / idMarkOut 0, markIn / markOut are made first */
export async function saveSection(section, markIn, markOut) {
    return postEndpoint('Video', 'SaveSection', { section, markIn, markOut });
}

/** Deletes the section, and its two marks when deleteMarks is set */
export async function deleteSection(id, deleteMarks) {
    return postEndpoint('Video', 'DeleteSection', { id, deleteMarks });
}

/** Creates the clip when its id is 0, otherwise updates it */
export async function saveClip(clip) {
    return postEndpoint('Video', 'SaveClip', { clip });
}

export async function deleteClip(id) {
    return postEndpoint('Video', 'DeleteClip', { id });
}
