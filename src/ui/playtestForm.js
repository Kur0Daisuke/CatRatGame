const AGREE = [
    ['strongly-disagree', 'Strongly disagree'],
    ['disagree', 'Disagree'],
    ['neutral', 'Neutral'],
    ['agree', 'Agree'],
    ['strongly-agree', 'Strongly agree']
];

const HARD = [
    ['far-too-easy', 'Far too easy'],
    ['bit-easy', 'A bit easy'],
    ['about-right', 'About right'],
    ['bit-hard', 'A bit hard'],
    ['far-too-hard', 'Far too hard'],
    ['didnt', "Didn't meet it"]
];

function num(n) {
    return String(n).padStart(2, '0');
}

function dots(name, label, options) {
    return options.map(([value, text]) => `
        <label class="playtest-choice">
            <input class="playtest-dot" type="radio" name="${name}" value="${value}">
            <span class="playtest-sr">${label}: ${text}</span>
        </label>
    `).join('');
}

function scaleHead(options) {
    return `<div class="playtest-scale-head" style="--cols:${options.length}" aria-hidden="true">
        <span></span>
        ${options.map(([, text]) => `<span>${text}</span>`).join('')}
    </div>`;
}

function scaleRow(n, name, label, options, stripe) {
    return `<div class="playtest-row${stripe ? ' is-stripe' : ''}" style="--cols:${options.length}">
        <p class="playtest-q"><span>${num(n)}</span> ${label}</p>
        ${dots(name, label, options)}
    </div>`;
}

function boxes(name, options, type) {
    return options.map(([value, text]) => `
        <label class="playtest-tick">
            <input class="playtest-box" type="${type}" name="${name}" value="${value}">
            <span>${text}</span>
        </label>
    `).join('');
}

function write(n, name, label) {
    return `<label class="playtest-write">
        <span class="playtest-q"><span>${num(n)}</span> ${label}</span>
        <textarea name="${name}" rows="3"></textarea>
    </label>`;
}

export function playtestSheetHtml() {
    const agreeRows = [
        [5, 'fun', 'GatoRato was fun to play.'],
        [6, 'relaxing', 'The game felt relaxing.'],
        [7, 'humour', 'The humour made me smile.'],
        [8, 'again', 'I would play GatoRato again.'],
        [9, 'recommend', 'I would recommend it to a friend.']
    ];
    const controlRows = [
        [10, 'move', 'Moving the cat felt responsive.'],
        [11, 'pounce', 'Pouncing felt satisfying.'],
        [12, 'skill', 'I understood the skill checks.'],
        [13, 'sound', 'I understood the sound meter.'],
        [14, 'bubbles', 'I knew what the bubbles would do.'],
        [15, 'types', 'I could tell the rat types apart.']
    ];
    const hardRows = [
        [16, 'dumb', 'Catching dumb rats'],
        [17, 'scouts', 'Catching scouts'],
        [18, 'pouncers', 'Catching pouncers'],
        [19, 'dog', 'Escaping the dog'],
        [20, 'skillHard', 'The skill checks'],
        [21, 'overall', 'The game overall']
    ];

    return `
        <form class="playtest-sheet" name="playtest" method="POST" role="dialog" aria-modal="true" aria-labelledby="playtest-title">
            <input type="hidden" name="form-name" value="playtest">
            <input type="hidden" name="subject" value="GatoRato playtest">
            <p class="playtest-hp" hidden><label>Don’t fill this in <input name="bot-field"></label></p>
            <header class="playtest-bar">
                <p id="playtest-title">Gato Rato · Playtest</p>
                <span data-playtest-pagenum>Page 1 of 2</span>
                <button type="button" class="playtest-close" data-close aria-label="Close">×</button>
            </header>
            <div class="playtest-scroll">
            <div data-playtest-page="1">
                <div class="playtest-body">
                    <p class="playtest-lead">Help us make GatoRato better. Answer from your own play session. No name needed. About 5–7 minutes.</p>
                    <p class="playtest-how"><span>How to answer:</span> <i class="playtest-dot is-sample" aria-hidden="true"></i> fill one circle per row</p>

                    <section>
                        <h3><b>A</b> Your session</h3>
                        <div class="playtest-ask">
                            <p class="playtest-q"><span>01</span> What did you play on?</p>
                            <div class="playtest-ticks">${boxes('device', [
                                ['phone', 'Phone'],
                                ['tablet', 'Tablet'],
                                ['desktop', 'Laptop / desktop'],
                                ['other', 'Other']
                            ], 'checkbox')}</div>
                        </div>
                        <div class="playtest-ask">
                            <p class="playtest-q"><span>02</span> Which browser?</p>
                            <div class="playtest-ticks">${boxes('browser', [
                                ['chrome', 'Chrome'],
                                ['safari', 'Safari'],
                                ['firefox', 'Firefox'],
                                ['edge', 'Edge'],
                                ['unsure', 'Not sure']
                            ], 'checkbox')}</div>
                        </div>
                        <div class="playtest-ask">
                            <p class="playtest-q"><span>03</span> Roughly how long did you play?</p>
                            <div class="playtest-ticks">${boxes('playTime', [
                                ['under-5', 'Under 5 min'],
                                ['5-15', '5–15 min'],
                                ['15-30', '15–30 min'],
                                ['over-30', 'Over 30 min']
                            ], 'radio')}</div>
                        </div>
                        <div class="playtest-ask">
                            <p class="playtest-q"><span>04</span> How many hunts did you finish?</p>
                            <div class="playtest-ticks">${boxes('hunts', [
                                ['none', 'None'],
                                ['1', '1'],
                                ['2-3', '2–3'],
                                ['4-plus', '4 or more']
                            ], 'radio')}</div>
                        </div>
                    </section>

                    <section>
                        <h3><b>B</b> Fun &amp; feel</h3>
                        <p class="playtest-prompt">How much do you agree?</p>
                        ${scaleHead(AGREE)}
                        ${agreeRows.map(([n, name, label], i) => scaleRow(n, name, label, AGREE, i % 2 === 1)).join('')}
                    </section>

                    <section>
                        <h3><b>C</b> Controls &amp; clarity</h3>
                        <p class="playtest-prompt">How much do you agree?</p>
                        ${scaleHead(AGREE)}
                        ${controlRows.map(([n, name, label], i) => scaleRow(n, name, label, AGREE, i % 2 === 1)).join('')}
                    </section>

                    <footer class="playtest-foot">
                        <span>gatorato.netlify.app</span>
                        <button type="button" data-playtest-next>Please turn over →</button>
                    </footer>
                </div>
            </div>

            <div data-playtest-page="2" hidden>
                <div class="playtest-body">
                    <section>
                        <h3><b>D</b> Difficulty</h3>
                        <p class="playtest-prompt">How hard was it?</p>
                        ${scaleHead(HARD)}
                        ${hardRows.map(([n, name, label], i) => scaleRow(n, name, label, HARD, i % 2 === 1)).join('')}
                    </section>

                    <section>
                        <h3><b>E</b> Bugs &amp; performance</h3>
                        <div class="playtest-ask">
                            <p class="playtest-q"><span>22</span> Did the game freeze, crash or reload?</p>
                            <div class="playtest-ticks">${boxes('crash', [
                                ['no', 'No'],
                                ['once', 'Once'],
                                ['more', 'More than once']
                            ], 'radio')}</div>
                        </div>
                        <div class="playtest-ask">
                            <p class="playtest-q"><span>23</span> How smoothly did it run?</p>
                            <div class="playtest-ticks">${boxes('smooth', [
                                ['very-choppy', 'Very choppy'],
                                ['bit-choppy', 'A bit choppy'],
                                ['smooth', 'Smooth'],
                                ['very-smooth', 'Very smooth']
                            ], 'radio')}</div>
                        </div>
                        ${write(24, 'bug', 'Describe any bug or anything strange. What happened, and what were you doing?')}
                    </section>

                    <section>
                        <h3><b>F</b> Last words</h3>
                        ${write(25, 'best', 'What was your best moment?')}
                        ${write(26, 'change', 'If you could change one thing, what would it be?')}
                    </section>

                    <p class="playtest-thanks">Thanks. The rats will be informed.</p>
                    <footer class="playtest-foot">
                        <button type="button" data-playtest-back>← Page 1</button>
                        <button type="submit" class="playtest-send">Send this in</button>
                    </footer>
                    <p class="playtest-status" role="status"></p>
                </div>
            </div>
            </div>
        </form>
    `;
}

export function bindPlaytestForm(root) {
    const form = root.querySelector('.playtest-sheet');
    if (!form) return;
    const status = form.querySelector('.playtest-status');

    function showPage(page) {
        form.querySelectorAll('[data-playtest-page]').forEach((el) => {
            el.hidden = el.dataset.playtestPage !== String(page);
        });
        const pageLabel = form.querySelector('[data-playtest-pagenum]');
        if (pageLabel) pageLabel.textContent = `Page ${page} of 2`;
        const scroller = form.querySelector('.playtest-scroll');
        if (scroller) scroller.scrollTop = 0;
    }

    form.querySelector('[data-playtest-next]')?.addEventListener('click', () => showPage(2));
    form.querySelector('[data-playtest-back]')?.addEventListener('click', () => showPage(1));

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (status) status.textContent = 'Sending…';
        const body = new URLSearchParams(new FormData(form)).toString();
        try {
            const res = await fetch('/__forms.html', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body
            });
            if (!res.ok) throw new Error(String(res.status));
            form.querySelectorAll('button, input, textarea').forEach((el) => {
                if (el.type !== 'hidden') el.disabled = true;
            });
            if (status) status.textContent = 'Got it. The rats will be informed.';
        } catch {
            if (status) status.textContent = 'Couldn’t send from here. It will go through on the live site.';
        }
    });

    return { showPage };
}
