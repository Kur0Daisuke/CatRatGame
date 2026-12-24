const COLORS = ['#f2d38a', '#e07a5f', '#81b29a', '#f4f1de', '#e8b4b8', '#7eb8da', '#fff6e4', '#d4a5ff'];

/**
 * Confetti cannons at the bottom-left and bottom-right edges of the screen.
 */
export function createWinConfetti(host=document.body) {
    const canvas = document.createElement('canvas');
    canvas.className = 'win-confetti';
    canvas.hidden = true;
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    let particles = [];
    let running = false;
    let raf = 0;
    let last = 0;

    function resize() {
        canvas.width = Math.max(1, window.innerWidth);
        canvas.height = Math.max(1, window.innerHeight);
    }

    function spray(side) {
        const speed = 520 + Math.random() * 640;
        const inward = 0.28 + Math.random() * 0.72;
        particles.push({
            x: side < 0 ? 6 + Math.random() * 18 : canvas.width - 6 - Math.random() * 18,
            y: canvas.height - 4 - Math.random() * 16,
            vx: -side * speed * inward,
            vy: -speed * (0.72 + Math.random() * 0.55),
            w: 6 + Math.random() * 7,
            h: 9 + Math.random() * 8,
            rot: Math.random() * Math.PI,
            spin: (Math.random() - 0.5) * 9,
            color: COLORS[Math.floor(Math.random() * COLORS.length)],
            life: 1
        });
    }

    function frame(now) {
        if (!running) return;
        const delta = Math.min(0.033, (now - last) / 1000 || 0.016);
        last = now;
        if (particles.length < 220) {
            const count = 2 + Math.floor(Math.random() * 2);
            for (let i = 0; i < count; i++) {
                spray(-1);
                spray(1);
            }
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const gravity = 980;
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.vy += gravity * delta;
            p.vx *= 0.992;
            p.x += p.vx * delta;
            p.y += p.vy * delta;
            p.rot += p.spin * delta;
            p.life -= delta * 0.28;
            if (p.life <= 0 || p.y > canvas.height + 40) {
                particles.splice(i, 1);
                continue;
            }
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
            ctx.restore();
        }
        raf = requestAnimationFrame(frame);
    }

    window.addEventListener('resize', () => {
        if (!canvas.hidden) resize();
    });

    return {
        start() {
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            resize();
            particles = [];
            canvas.hidden = false;
            running = true;
            last = performance.now();
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(frame);
        },
        stop() {
            running = false;
            cancelAnimationFrame(raf);
            particles = [];
            canvas.hidden = true;
            ctx?.clearRect(0, 0, canvas.width, canvas.height);
        }
    };
}
