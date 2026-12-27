import { onLanguageChange, t } from '../i18n/index.js';

export class StaminaVisual {
    constructor() {
        this.meterEl = document.createElement('div');
        this.meterEl.className = 'stamina-meter';
        this.meterEl.innerHTML = `
          <div class="stamina-meter-label">${t('hud.stamina')}</div>
          <div class="stamina-meter-track">
            <div class="stamina-meter-fill"></div>
          </div>
          <div class="stamina-meter-hint"></div>
        `;
        document.body.appendChild(this.meterEl);
        this.meterFill = this.meterEl.querySelector('.stamina-meter-fill');
        this.meterHint = this.meterEl.querySelector('.stamina-meter-hint');
        this.meterLabel = this.meterEl.querySelector('.stamina-meter-label');
        onLanguageChange(() => {
            this.meterLabel.textContent = t('hud.stamina');
        });
    }

    update(player) {
        const max = player.staminaMax ?? 100;
        const current = player.stamina ?? 0;
        const ratio = max > 0 ? current / max : 0;

        this.meterFill.style.width = `${(ratio * 100).toFixed(1)}%`;
        const exhausted = Boolean(player.winded);
        this.meterEl.classList.toggle('stamina-meter--low', exhausted);
        this.meterEl.classList.toggle('stamina-meter--drinking', player.isDrinking || (player.atHome && current < max));
        this.meterHint.textContent = '';

        this.meterFill.style.background =
            ratio > 0.75
                ? 'linear-gradient(90deg, #3d9a2a, #7dff45)'
                : ratio > 0.25
                  ? 'linear-gradient(90deg, #e0b025, #f0d45a)'
                  : 'linear-gradient(90deg, #c43c3c, #8a1818)';
    }
}
