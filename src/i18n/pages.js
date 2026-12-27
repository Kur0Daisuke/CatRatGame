/**
 * One line per page of the cat's journal:
 * the cat's name for it, the real name, one or two habits, the theory and the quote.
 */
export function pages(list) {
    const texts = {};
    for (const [id,[name,real,...rest]] of Object.entries(list)) {
        const quote = rest.pop(), why = rest.pop();
        Object.assign(texts,{[`notes.${id}.name`]:name,[`notes.${id}.real`]:real,[`notes.${id}.why`]:why,[`notes.${id}.quote`]:quote});
        rest.forEach((habit,i) => { texts[`notes.${id}.habit${i}`] = habit; });
    }
    return texts;
}
