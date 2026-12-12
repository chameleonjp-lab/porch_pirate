// Reference groups shared by the scene and translation checks.
import {dialogueFor} from '../i18n/dialogue.mjs';
const groups=["driverSeated", "driverEject", "bikeOrder", "arrest", "protest", "pairProtest", "ride", "chase", "backseat", "driverRide", "driverChase", "driverBack", "remount", "abandon", "foot", "bugs", "glove", "motor", "kick", "pitRide", "scooter0", "scooter1", "scooter2", "scooter3", "scooter4", "scooter5", "scooter6", "scooter7", "scooter8", "scooter9", "rider0", "rider1", "rider2", "rider3", "rider4", "rider5", "rider6", "rider7", "rider8", "rider9", "cruiser0", "cruiser1", "cruiser2", "cruiser3", "cruiser4", "cruiser5", "cruiser6", "cruiser7", "cruiser8", "cruiser9"];
export const scripts=Object.fromEntries(groups.map(id=>[id,dialogueFor('ja')[id]]));
