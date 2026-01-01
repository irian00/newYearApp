<script lang="ts">
	type Phase = 'input' | 'playing' | 'result';
	type HazardType = 'wind' | 'snow' | 'dark' | 'none';

	const GAME_SECONDS = 10;

	// 100% の基準タップ数を増やす（ここをさらに上げてもOK）
	const CHEER_TARGET = 200;

	// コンボ判定：この秒数以内に次のタップがあれば継続
	const COMBO_WINDOW_MS = 550;

	let goal = '';
	let phase: Phase = 'input';

	let timeLeft = GAME_SECONDS;
	let score = 0;
	let bestScore = 0;

	// チア演出（結果表示時）
	let cheering = false;

	// タイマー
	let timer: ReturnType<typeof setInterval> | null = null;

	// コンボ
	let combo = 0;
	let multiplier = 1;
	let lastTapAt = 0;

	// 障害物（ハザード）
	let hazard: HazardType = 'none';
	let hazardText = '';
	let hazardUntil = 0;
	let hazardTimer: ReturnType<typeof setInterval> | null = null;

	function startGame() {
		if (!goal.trim()) return;

		cleanupTimers();

		phase = 'playing';
		score = 0;
		timeLeft = GAME_SECONDS;

		// combo reset
		combo = 0;
		multiplier = 1;
		lastTapAt = 0;

		// hazard reset
		hazard = 'none';
		hazardText = '';
		hazardUntil = 0;

		timer = setInterval(() => {
			timeLeft -= 1;
			if (timeLeft <= 0) finishGame();
		}, 1000);

		// 200ms ごとに「障害物の開始/終了」を管理
		hazardTimer = setInterval(() => {
			if (phase !== 'playing') return;

			const now = Date.now();

			// 終了判定
			if (hazard !== 'none' && now >= hazardUntil) {
				hazard = 'none';
				hazardText = '';
				hazardUntil = 0;
			}

			// 発生判定：何も起きていない時に、一定確率で発生
			// ※確率はここで調整可能
			if (hazard === 'none') {
				const r = Math.random();
				// 1回あたり3%程度（10秒のゲームなら数回起きる想定）
				if (r < 0.03) {
					const pick = Math.random();
					if (pick < 0.34) {
						hazard = 'wind';
						hazardText = '突風！ボタンが揺れる！';
					} else if (pick < 0.67) {
						hazard = 'snow';
						hazardText = '吹雪！視界が悪い！';
					} else {
						hazard = 'dark';
						hazardText = '暗闇！集中力勝負！';
					}
					// 1.6〜2.6秒程度持続
					hazardUntil = now + (1600 + Math.floor(Math.random() * 1000));
				}
			}
		}, 200);
	}

	function tap() {
		if (phase !== 'playing') return;

		const now = Date.now();

		// コンボ継続 or リセット
		if (lastTapAt && now - lastTapAt <= COMBO_WINDOW_MS) {
			combo += 1;
		} else {
			combo = 1;
		}
		lastTapAt = now;

		// 倍率ロジック（段階的に上がる）
		// 例: 1-9: x1, 10-19: x2, 20-34: x3, 35-49: x4, 50+: x5
		if (combo >= 50) multiplier = 5;
		else if (combo >= 35) multiplier = 4;
		else if (combo >= 20) multiplier = 3;
		else if (combo >= 10) multiplier = 2;
		else multiplier = 1;

		// 障害物のペナルティ（押せてもスコアが伸びにくい）
		// wind: 0.9倍 / snow: 0.8倍 / dark: 0.7倍
		let hazardFactor = 1;
		if (hazard === 'wind') hazardFactor = 0.9;
		if (hazard === 'snow') hazardFactor = 0.8;
		if (hazard === 'dark') hazardFactor = 0.7;

		// 1タップの加点（最低1は入る）
		const add = Math.max(1, Math.round(multiplier * hazardFactor));
		score += add;
	}

	function finishGame() {
		cleanupTimers();

		bestScore = Math.max(bestScore, score);
		phase = 'result';

		cheering = true;
		setTimeout(() => {
			cheering = false;
		}, 5000);
	}

	function reset() {
		cleanupTimers();
		cheering = false;

		phase = 'input';
		timeLeft = GAME_SECONDS;
		score = 0;
		combo = 0;
		multiplier = 1;
		lastTapAt = 0;

		hazard = 'none';
		hazardText = '';
		hazardUntil = 0;
	}

	function cleanupTimers() {
		if (timer) clearInterval(timer);
		timer = null;
		if (hazardTimer) clearInterval(hazardTimer);
		hazardTimer = null;
	}

	function rankOf(s: number) {
		// 目標値を上げたのでランク閾値も引き上げ（必要なら調整）
		if (s >= 900) return { rank: 'S', msg: '異次元。応援で世界を救う。' };
		if (s >= 650) return { rank: 'A', msg: '熱量MAX。勝ち確。' };
		if (s >= 420) return { rank: 'B', msg: '良い！このペースで伸びる。' };
		return { rank: 'C', msg: 'ここから上げていこう。' };
	}

	$: rank = rankOf(score);
	$: meter = Math.min(100, Math.round((score / CHEER_TARGET) * 100));
</script>

<div class="container {hazard === 'dark' ? 'darken' : ''}">
	{#if phase === 'input'}
		<div class="card">
			<h1>今年の目標は？</h1>
			<input type="text" bind:value={goal} placeholder="例：卒論を最高に仕上げる" />
			<button class="primary" on:click={startGame}>ゲーム開始</button>
			<p class="hint">10秒間、ボタンを連打して応援パワーをためよう</p>
			<p class="hint small">100%到達目安：{CHEER_TARGET}pt</p>
		</div>
	{/if}

	{#if phase === 'playing'}
		<div class="card">
			<h2 class="goal">目標：{goal}</h2>

			<div class="stats">
				<div class="stat">
					<div class="label">残り</div>
					<div class="value">{timeLeft}s</div>
				</div>
				<div class="stat">
					<div class="label">スコア</div>
					<div class="value">{score}</div>
				</div>
				<div class="stat">
					<div class="label">ベスト</div>
					<div class="value">{bestScore}</div>
				</div>
			</div>

			<div class="comboRow">
				<div class="comboBox">
					<div class="label">コンボ</div>
					<div class="comboVal">{combo}</div>
				</div>
				<div class="comboBox">
					<div class="label">倍率</div>
					<div class="comboVal">x{multiplier}</div>
				</div>
			</div>

			<div class="meterWrap" aria-label="cheer meter">
				<div class="meter">
					<div class="fill" style="width:{meter}%"></div>
				</div>
				<div class="meterText">応援パワー {meter}%（{CHEER_TARGET}ptで100%）</div>
			</div>

			{#if hazard !== 'none'}
				<div class="hazard">
					<span class="hazardBadge">{hazard.toUpperCase()}</span>
					<span>{hazardText}</span>
				</div>
			{/if}

			<button
				class="tapBtn {hazard === 'wind' ? 'windy' : ''}"
				on:mousedown|preventDefault={tap}
				on:touchstart|preventDefault={tap}
				on:click={tap}
			>
				連打で応援！
			</button>

			{#if hazard === 'snow'}
				<div class="snow">
					{#each Array(40) as _, i}
						<span style="--i:{i}"></span>
					{/each}
				</div>
			{/if}

			<button class="ghost" on:click={finishGame}>終了</button>
		</div>
	{/if}

	{#if phase === 'result'}
		<div class="card">
			<h2>結果</h2>

			<div class="result">
				<div class="big">{score}</div>
				<div class="sub">ポイント</div>
			</div>

			<div class="rank">
				<div class="badge">{rank.rank}</div>
				<div class="rankMsg">{rank.msg}</div>
			</div>

			<p class="finalGoal">「{goal}」</p>
			<p class="finalMsg">応援は積み上がる。今日の1回を、明日も。</p>

			<div class="actions">
				<button class="primary" on:click={startGame}>もう一回</button>
				<button class="ghost" on:click={reset}>目標を変える</button>
			</div>
		</div>
	{/if}

	{#if cheering}
		<div class="cheer">
			<div class="bg"></div>

			<div class="message">
				<h2>🔥 {goal} 🔥</h2>
				<p>最終スコア：{score}pt（{rank.rank}）</p>
			</div>

			<div class="confetti">
				{#each Array(90) as _, i}
					<span style="--i:{i}"></span>
				{/each}
			</div>
		</div>
	{/if}
</div>

<style>
.container {
	min-height: 100vh;
	display: flex;
	justify-content: center;
	align-items: center;
	padding: 24px;
	background: linear-gradient(135deg, #020024, #090979, #00d4ff);
	color: white;
	font-family: system-ui;
	position: relative;
}
.container.darken::before {
	content: "";
	position: fixed;
	inset: 0;
	background: rgba(0,0,0,0.55);
	z-index: 1;
	pointer-events: none;
}
.card {
	width: min(560px, 100%);
	background: rgba(255, 255, 255, 0.08);
	border: 1px solid rgba(255, 255, 255, 0.18);
	backdrop-filter: blur(10px);
	border-radius: 16px;
	padding: 24px;
	box-shadow: 0 20px 60px rgba(0,0,0,0.35);
	text-align: center;
	position: relative;
	z-index: 2;
}

h1 { font-size: 2.2rem; margin: 0 0 14px; }
.goal { margin: 0 0 16px; font-size: 1.2rem; opacity: 0.95; }

input {
	padding: 14px 14px;
	font-size: 1.05rem;
	border-radius: 10px;
	border: none;
	width: 100%;
	margin: 10px 0 14px;
	outline: none;
}

.hint { margin: 10px 0 0; opacity: 0.85; font-size: 0.95rem; }
.hint.small { font-size: 0.85rem; opacity: 0.8; }

.stats {
	display: grid;
	grid-template-columns: repeat(3, 1fr);
	gap: 10px;
	margin: 12px 0 10px;
}
.stat { background: rgba(0,0,0,0.18); border-radius: 12px; padding: 10px; }
.label { font-size: 0.8rem; opacity: 0.85; }
.value { font-size: 1.5rem; font-weight: 700; }

.comboRow {
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 10px;
	margin: 10px 0 14px;
}
.comboBox { background: rgba(0,0,0,0.18); border-radius: 12px; padding: 10px; }
.comboVal { font-size: 1.6rem; font-weight: 900; }

.meterWrap { margin: 12px 0 12px; }
.meter {
	height: 14px;
	background: rgba(0,0,0,0.25);
	border-radius: 999px;
	overflow: hidden;
	border: 1px solid rgba(255,255,255,0.18);
}
.fill {
	height: 100%;
	background: linear-gradient(90deg, #ff0080, #ffd000, #00ffcc);
	transition: width 0.08s linear;
}
.meterText { margin-top: 8px; opacity: 0.9; font-size: 0.95rem; }

button {
	border: none;
	border-radius: 12px;
	padding: 12px 16px;
	font-size: 1.05rem;
	cursor: pointer;
	transition: transform 0.12s ease;
	user-select: none;
}
button:active { transform: scale(0.98); }

.primary {
	width: 100%;
	background: linear-gradient(45deg, #ff0080, #ff8c00);
	color: white;
	font-weight: 700;
}
.ghost {
	margin-top: 12px;
	width: 100%;
	background: rgba(255,255,255,0.12);
	color: white;
}

.tapBtn {
	margin-top: 6px;
	width: 100%;
	padding: 18px 16px;
	font-size: 1.35rem;
	font-weight: 800;
	background: linear-gradient(45deg, #00d4ff, #7c4dff);
	color: white;
	box-shadow: 0 10px 30px rgba(0,0,0,0.25);
	position: relative;
}

.tapBtn.windy {
	animation: wind 0.12s infinite alternate;
}
@keyframes wind {
	from { transform: translateX(-6px) rotate(-0.8deg); }
	to { transform: translateX(6px) rotate(0.8deg); }
}

.hazard {
	margin: 10px 0 4px;
	display: inline-flex;
	gap: 10px;
	align-items: center;
	padding: 10px 12px;
	border-radius: 999px;
	background: rgba(0,0,0,0.25);
	border: 1px solid rgba(255,255,255,0.18);
}
.hazardBadge {
	font-weight: 900;
	background: rgba(255,255,255,0.15);
	padding: 4px 10px;
	border-radius: 999px;
}

/* 吹雪（前景） */
.snow {
	position: absolute;
	inset: 0;
	pointer-events: none;
	overflow: hidden;
	z-index: 3;
}
.snow span {
	position: absolute;
	width: 8px;
	height: 8px;
	border-radius: 999px;
	background: rgba(255,255,255,0.95);
	left: calc(var(--i) * 2.5%);
	top: -10px;
	animation: snowFall 1.6s linear infinite;
	animation-delay: calc(var(--i) * 0.05s);
	filter: blur(0.2px);
}
@keyframes snowFall {
	to { transform: translateY(120vh) translateX(20px); opacity: 0.75; }
}

.result { margin: 8px 0 8px; display: grid; place-items: center; }
.big { font-size: 4rem; font-weight: 900; line-height: 1; }
.sub { opacity: 0.9; }

.rank { margin: 14px 0 10px; display: flex; gap: 10px; align-items: center; justify-content: center; }
.badge {
	width: 52px;
	height: 52px;
	display: grid;
	place-items: center;
	border-radius: 999px;
	background: rgba(255,255,255,0.15);
	border: 1px solid rgba(255,255,255,0.22);
	font-size: 1.6rem;
	font-weight: 900;
}
.rankMsg { font-size: 1.05rem; opacity: 0.95; }

.finalGoal { margin: 10px 0 2px; font-weight: 700; }
.finalMsg { margin: 0 0 14px; opacity: 0.9; }
.actions { display: grid; gap: 10px; }

/* 結果演出（全画面） */
.cheer {
	position: fixed;
	inset: 0;
	overflow: hidden;
	display: flex;
	justify-content: center;
	align-items: center;
	z-index: 100;
}
.bg {
	position: absolute;
	inset: 0;
	background: radial-gradient(circle at center, #ff0080, #000);
	animation: pulse 0.9s infinite alternate;
}
.message {
	position: relative;
	text-align: center;
	z-index: 2;
	animation: zoom 0.8s ease-out;
	padding: 16px 20px;
}
.message h2 { font-size: 2.6rem; margin: 0 0 8px; }
.message p { font-size: 1.4rem; color: #ffd700; margin: 0; }

/* 紙吹雪 */
.confetti span {
	position: absolute;
	width: 10px;
	height: 22px;
	background: hsl(calc(var(--i) * 10), 100%, 60%);
	left: calc(var(--i) * 1.1%);
	top: -24px;
	animation: fall 2.7s linear infinite;
	animation-delay: calc(var(--i) * 0.03s);
	border-radius: 2px;
}
@keyframes fall {
	to { transform: translateY(120vh) rotate(720deg); }
}
@keyframes pulse {
	from { opacity: 0.65; }
	to { opacity: 1; }
}
@keyframes zoom {
	from { transform: scale(0.25); opacity: 0; }
	to { transform: scale(1); opacity: 1; }
}
</style>
