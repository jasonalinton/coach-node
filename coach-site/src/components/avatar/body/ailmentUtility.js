/* Shared by the Body tab and the ailment item panel */

/* 0-10 pain color: green (none), yellow (mild), amber (moderate), red (severe) */
export function painColor(pain) {
    if (pain == undefined) return "#ADB5BD";
    if (pain >= 7) return "#E5484D";
    if (pain >= 4) return "#F2A33A";
    if (pain >= 1) return "#E8C547";
    return "#46A758";
}

/* Entries with a pain value, oldest first */
export function painEntries(ailment) {
    return (ailment?.entries || []).filter(x => x.pain != undefined);
}

export function latestEntry(ailment) {
    let entries = ailment?.entries || [];
    return entries[entries.length - 1];
}

export function latestPain(ailment) {
    let entries = painEntries(ailment);
    return entries.length ? entries[entries.length - 1].pain : undefined;
}

/* Latest pain against the last one logged at least `days` days before it (or the first one).
   Returns { from, to } or undefined when there aren't two values to compare */
export function painTrend(ailment, days = 14) {
    // Earlier times (before the ailment started) don't count toward how it's changed
    let entries = painEntries(ailment).filter(x => !x.idIteration);
    if (entries.length < 2) return undefined;
    let last = entries[entries.length - 1];
    let cutoff = new Date(last.dateTime).getTime() - days * 24 * 60 * 60 * 1000;
    let earlier = [...entries].reverse().find(x => new Date(x.dateTime).getTime() <= cutoff) || entries[0];
    return { from: earlier.pain, to: last.pain };
}

export function daysSince(date) {
    if (!date) return undefined;
    let start = typeof date == "string" ? date.toDate() : date;
    let today = new Date();
    today.setHours(0, 0, 0, 0);
    start = new Date(start);
    start.setHours(0, 0, 0, 0);
    return Math.round((today - start) / (24 * 60 * 60 * 1000)) + 1;
}

export function formatEntryDate(dateTime) {
    let date = new Date(dateTime);
    let today = new Date();
    let yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
    if (date.toDateString() == today.toDateString()) return "Today";
    if (date.toDateString() == yesterday.toDateString()) return "Yesterday";
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/* A starting name for an ailment from where the avatar was clicked (x, y are 0-1 of the image).
   The avatar faces the viewer, so the viewer's left is the body's right */
export function regionFromPoint(x, y) {
    let side = Math.abs(x - 0.5) < 0.08 ? undefined : (x < 0.5 ? "right" : "left");
    let regions = [
        [0.10, "Head"], [0.15, "Neck"], [0.24, "Shoulder"], [0.36, "Chest"], [0.42, "Elbow"], [0.50, "Abdomen"],
        [0.58, "Hip"], [0.68, "Thigh"], [0.76, "Knee"], [0.90, "Calf"], [0.96, "Ankle"], [1.01, "Foot"]
    ];
    let name = regions.find(([max]) => y < max)[1];
    // Arms hang outside the torso
    if (y > 0.24 && y < 0.58 && Math.abs(x - 0.5) > 0.26) {
        name = y < 0.36 ? "Upper arm" : y < 0.46 ? "Elbow" : y < 0.54 ? "Forearm" : "Wrist";
    }
    let paired = !["Head", "Neck", "Chest", "Abdomen"].includes(name);
    if (!paired) side = undefined;
    return { name: side ? `${side == "left" ? "Left" : "Right"} ${name.toLowerCase()}` : name, side };
}
