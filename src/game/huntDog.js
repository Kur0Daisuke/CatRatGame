/** Scouts deliver cat reports to the yard dog through this. */
let huntDog = null;

export function setHuntDog(dog) {
    huntDog = dog;
}

/** True once the yard dog has landed, even if a UFO has temporarily hidden it. */
export function dogHasArrived(dog = huntDog) {
    if (!dog) return false;
    if (dog.dropping) return false;
    return dog.deployed === true;
}

/** True once the yard dog has landed and is still in the garden. */
export function dogIsPresent(dog = huntDog) {
    if (!dog) return false;
    if (dog.deployed === false || dog.dropping) return false;
    if (dog.container && dog.container.visible === false) return false;
    return true;
}

export function getHuntDog() {
    return dogIsPresent(huntDog) ? huntDog : null;
}
