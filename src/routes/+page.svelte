<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import { browser } from '$app/environment';
	import type { PageData } from './$types';

	type Phase = 'input' | 'playing' | 'result';
	type HazardType = 'wind' | 'snow' | 'dark' | 'none';

	const GAME_SECONDS = 10;

	// 100% の基準（難しくしたいならさらに上げる）
	const CHEER_TARGET = 260;

	// コンボ判定
	const COMBO_WINDOW_MS = 520;

	// 逃げ回る設定
	const BTN_W = 220; // おおよそのボタン幅
	const BTN_H = 76; // おおよそのボタン高さ
	const SAFE_MARGIN = 12;

	// 自動移動の基本間隔（ms）
	const MOVE_INTERVAL_MS = 520;

	export let data: PageData;

	let goal = '';
	let newGoalContent = '';
	let phase: Phase = 'input';

	let timeLeft = GAME_SECONDS;
	let score = 0;
	let bestScore = 0;

	let cheering = false;

	let timer: ReturnType<typeof setInterval> | null = null;
	let hazardTimer: ReturnType<typeof setInterval> | null = null;
	let moveTimer: ReturnType<typeof setInterval> | null = null;

	// コンボ
	let combo = 0;
	let multiplier = 1;
	let lastTapAt = 0;

	// 障害物
	let hazard: HazardType = 'none';
	let hazardText = '';
	let hazardUntil = 0;

	// 逃げ回るボタン位置（fixed）
	let btnX = 0;
	let btnY = 0;

	// 視認性のため（プレイ中のみボタン表示）
	$: isPlaying = phase === 'playing';

	function clamp(v: number, min: number, max: number) {
		return Math.max(min, Math.min(max, v));
	}

	function randInt(min: number, max: number) {
		return Math.floor(Math.random() * (max - min + 1)) + min;
	}

	function placeButtonRandom() {
		if (!browser) return;
		// viewport を基準にランダム配置（はみ出し防止）
		const vw = window.innerWidth;
		const vh = window.innerHeight;

		const maxX = vw - BTN_W - SAFE_MARGIN;
		const maxY = vh - BTN_H - SAFE_MARGIN;

		btnX = randInt(SAFE_MARGIN, Math.max(SAFE_MARGIN, maxX));
		btnY = randInt(SAFE_MARGIN, Math.max(SAFE_MARGIN, maxY));
	}

	function cleanupTimers() {
		if (timer) clearInterval(timer);
		timer = null;

		if (hazardTimer) clearInterval(hazardTimer);
		hazardTimer = null;

		if (moveTimer) clearInterval(moveTimer);
		moveTimer = null;
	}

	async function startGame() {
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

		await tick();
		placeButtonRandom();

		timer = setInterval(() => {
			timeLeft -= 1;
			if (timeLeft <= 0) finishGame();
		}, 1000);

		// 障害物管理
		hazardTimer = setInterval(() => {
			if (phase !== 'playing') return;

			const now = Date.now();

			if (hazard !== 'none' && now >= hazardUntil) {
				hazard = 'none';
				hazardText = '';
				hazardUntil = 0;
			}

			if (hazard === 'none') {
				const r = Math.random();
				if (r < 0.035) {
					const pick = Math.random();
					if (pick < 0.34) {
						hazard = 'wind';
						hazardText = '突風！さらに逃げる！';
					} else if (pick < 0.67) {
						hazard = 'snow';
						hazardText = '吹雪！見えにくい！';
					} else {
						hazard = 'dark';
						hazardText = '暗闇！集中力勝負！';
					}
					hazardUntil = now + (1600 + Math.floor(Math.random() * 1200));
				}
			}
		}, 200);

		// ボタンを逃がす（障害物に応じて速度変化）
		moveTimer = setInterval(() => {
			if (phase !== 'playing') return;

			// 風の時はより頻繁にワープして難易度UP
			if (hazard === 'wind' && Math.random() < 0.6) {
				placeButtonRandom();
				return;
			}

			// 通常は一定確率で移動
			const p = hazard === 'snow' ? 0.55 : hazard === 'dark' ? 0.45 : 0.40;
			if (Math.random() < p) placeButtonRandom();
		}, MOVE_INTERVAL_MS);

		if (browser) window.addEventListener('resize', handleResize);
	}

	function handleResize() {
		if (!browser) return;
		// 画面サイズ変更時にボタンがはみ出さないよう補正
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		btnX = clamp(btnX, SAFE_MARGIN, Math.max(SAFE_MARGIN, vw - BTN_W - SAFE_MARGIN));
		btnY = clamp(btnY, SAFE_MARGIN, Math.max(SAFE_MARGIN, vh - BTN_H - SAFE_MARGIN));
	}

	function tap() {
		if (phase !== 'playing') return;

		const now = Date.now();

		// コンボ
		if (lastTapAt && now - lastTapAt <= COMBO_WINDOW_MS) combo += 1;
		else combo = 1;
		lastTapAt = now;

		if (combo >= 60) multiplier = 6;
		else if (combo >= 45) multiplier = 5;
		else if (combo >= 30) multiplier = 4;
		else if (combo >= 18) multiplier = 3;
		else if (combo >= 10) multiplier = 2;
		else multiplier = 1;

		let hazardFactor = 1;
		if (hazard === 'wind') hazardFactor = 0.85;
		if (hazard === 'snow') hazardFactor = 0.75;
		if (hazard === 'dark') hazardFactor = 0.65;

		const add = Math.max(1, Math.round(multiplier * hazardFactor));
		score += add;

		// 押された瞬間にも逃げる（難易度の本体）
		placeButtonRandom();
	}

	function finishGame() {
		if (phase !== 'playing') return;

		cleanupTimers();
		if (browser) window.removeEventListener('resize', handleResize);

		bestScore = Math.max(bestScore, score);
		phase = 'result';

		cheering = true;
		setTimeout(() => (cheering = false), 5000);
	}

	function reset() {
		cleanupTimers();
		if (browser) window.removeEventListener('resize', handleResize);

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

	function rankOf(s: number) {
		if (s >= 1100) return { rank: 'S', msg: 'あなたの集中力、異常値。' };
		if (s >= 800) return { rank: 'A', msg: '相当強い。勝ちにいける。' };
		if (s >= 520) return { rank: 'B', msg: '良い。まだ伸びる。' };
		return { rank: 'C', msg: '難しいが、慣れればいける。' };
	}

	$: rank = rankOf(score);
	$: meter = Math.min(100, Math.round((score / CHEER_TARGET) * 100));

	onDestroy(() => {
		cleanupTimers();
		if (browser) window.removeEventListener('resize', handleResize);
	});
</script>

<div class="container {hazard === 'dark' ? 'darken' : ''}">
	{#if phase === 'input'}
		<div class="card">
			<h1>今年の目標は？</h1>
			<input type="text" bind:value={goal} placeholder="例：卒論を最高に仕上げる" />
			<button class="primary" on:click={startGame}>ゲーム開始</button>
			<p class="hint">10秒間、逃げ回るボタンを追いかけて連打</p>
			<p class="hint small">100%到達目安：{CHEER_TARGET}pt（かなり厳しめ）</p>
		</div>
	{/if}

	{#if phase === 'playing'}
		<div class="hud">
			<div class="hudRow">
				<div class="pill">残り {timeLeft}s</div>
				<div class="pill">スコア {score}</div>
				<div class="pill">ベスト {bestScore}</div>
			</div>

			<div class="hudRow">
				<div class="pill">コンボ {combo}</div>
				<div class="pill">倍率 x{multiplier}</div>
				<div class="pill">応援 {meter}%</div>
			</div>

			{#if hazard !== 'none'}
				<div class="hazard">
					<span class="hazardBadge">{hazard.toUpperCase()}</span>
					<span>{hazardText}</span>
				</div>
			{/if}

			<div class="goalLine">目標：{goal}</div>
		</div>

		<!-- 逃げ回るボタン（画面固定配置） -->
		<button
			class="tapBtn {hazard === 'wind' ? 'windy' : ''}"
			style="left:{btnX}px; top:{btnY}px;"
			on:mousedown|preventDefault={tap}
			on:touchstart|preventDefault={tap}
			on:click={tap}
		>
			連打で応援！
		</button>

		{#if hazard === 'snow'}
			<div class="snow">
				{#each Array(60) as _, i}
					<span style="--i:{i}"></span>
				{/each}
			</div>
		{/if}

		<button class="quit" on:click={finishGame}>終了</button>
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
			<p class="finalMsg">追いかけ切れた分だけ、前に進む。</p>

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

	{#if phase !== 'playing'}
		<div class="card dbCard">
			<h2>応援ゴール管理</h2>
			<form method="POST" action="?/create" class="dbForm">
				<input
					class="dbInput"
					type="text"
					name="content"
					placeholder="新しい目標を追加"
					bind:value={newGoalContent}
				/>
				<button class="primary" type="submit">追加</button>
			</form>

			{#if data.goals.length === 0}
				<p class="hint">まだデータがありません。</p>
			{:else}
				<ul class="goalList">
					{#each data.goals as item}
						<li class="goalItem">
							<form method="POST" action="?/rename" class="inlineForm">
								<input type="hidden" name="id" value={item.id} />
								<input class="dbInput" type="text" name="content" value={item.content} />
								<button class="ghost" type="submit">更新</button>
							</form>

							<div class="goalMeta">
								<span>応援: {item.cheers}</span>
								<div class="goalActions">
									<form method="POST" action="?/cheer">
										<input type="hidden" name="id" value={item.id} />
										<button class="primary small" type="submit">+1</button>
									</form>
									<form method="POST" action="?/delete">
										<input type="hidden" name="id" value={item.id} />
										<button class="ghost small" type="submit">削除</button>
									</form>
								</div>
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	{/if}
</div>

<style>
.container {
	min-height: 100vh;
	background: linear-gradient(135deg, #020024, #090979, #00d4ff);
	color: white;
	font-family: system-ui;
	position: relative;
	overflow: hidden;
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
	width: min(560px, 92vw);
	margin: 0 auto;
	background: rgba(255, 255, 255, 0.08);
	border: 1px solid rgba(255, 255, 255, 0.18);
	backdrop-filter: blur(10px);
	border-radius: 16px;
	padding: 24px;
	box-shadow: 0 20px 60px rgba(0,0,0,0.35);
	text-align: center;
	position: relative;
	z-index: 2;
	top: 12vh;
}

h1 { font-size: 2.2rem; margin: 0 0 14px; }

input {
	padding: 14px;
	font-size: 1.05rem;
	border-radius: 10px;
	border: none;
	width: 100%;
	margin: 10px 0 14px;
	outline: none;
}

.hint { margin: 10px 0 0; opacity: 0.85; font-size: 0.95rem; }
.hint.small { font-size: 0.85rem; opacity: 0.8; }

button {
	border: none;
	border-radius: 12px;
	cursor: pointer;
	user-select: none;
}
.primary {
	width: 100%;
	padding: 12px 16px;
	font-size: 1.05rem;
	font-weight: 800;
	background: linear-gradient(45deg, #ff0080, #ff8c00);
	color: white;
}
.ghost {
	width: 100%;
	padding: 12px 16px;
	font-size: 1.05rem;
	background: rgba(255,255,255,0.12);
	color: white;
}
.actions { display: grid; gap: 10px; }

.hud {
	position: fixed;
	top: 14px;
	left: 50%;
	transform: translateX(-50%);
	width: min(820px, 94vw);
	z-index: 2;
}
.hudRow {
	display: flex;
	gap: 10px;
	justify-content: center;
	flex-wrap: wrap;
	margin-bottom: 10px;
}
.pill {
	background: rgba(0,0,0,0.22);
	border: 1px solid rgba(255,255,255,0.16);
	border-radius: 999px;
	padding: 8px 12px;
	font-weight: 700;
}
.goalLine {
	margin-top: 6px;
	text-align: center;
	opacity: 0.95;
	font-weight: 700;
}

.hazard {
	display: inline-flex;
	gap: 10px;
	align-items: center;
	justify-content: center;
	padding: 10px 12px;
	border-radius: 999px;
	background: rgba(0,0,0,0.25);
	border: 1px solid rgba(255,255,255,0.18);
	margin: 0 auto;
}
.hazardBadge {
	font-weight: 900;
	background: rgba(255,255,255,0.15);
	padding: 4px 10px;
	border-radius: 999px;
}

/* 逃げ回るメインボタン */
.tapBtn {
	position: fixed;
	width: 220px;
	height: 76px;
	display: grid;
	place-items: center;
	font-size: 1.25rem;
	font-weight: 900;
	color: white;
	background: linear-gradient(45deg, #00d4ff, #7c4dff);
	box-shadow: 0 12px 40px rgba(0,0,0,0.35);
	z-index: 3;
	transition: left 0.12s ease, top 0.12s ease;
}
.tapBtn:active { transform: scale(0.98); }

.tapBtn.windy {
	animation: wind 0.10s infinite alternate;
}
@keyframes wind {
	from { transform: translateX(-6px) rotate(-0.8deg); }
	to { transform: translateX(6px) rotate(0.8deg); }
}

.quit {
	position: fixed;
	bottom: 16px;
	right: 16px;
	z-index: 2;
	padding: 10px 12px;
	border-radius: 12px;
	background: rgba(255,255,255,0.14);
	color: white;
	font-weight: 800;
}

/* 吹雪 */
.snow {
	position: fixed;
	inset: 0;
	pointer-events: none;
	overflow: hidden;
	z-index: 2;
}
.snow span {
	position: absolute;
	width: 8px;
	height: 8px;
	border-radius: 999px;
	background: rgba(255,255,255,0.95);
	left: calc(var(--i) * 1.7%);
	top: -10px;
	animation: snowFall 1.4s linear infinite;
	animation-delay: calc(var(--i) * 0.03s);
	filter: blur(0.2px);
}
@keyframes snowFall {
	to { transform: translateY(120vh) translateX(22px); opacity: 0.75; }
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

.dbCard {
	margin: 18px auto 40px;
	top: auto;
}

.dbForm {
	display: grid;
	gap: 10px;
	margin-bottom: 12px;
}

.dbInput {
	background: rgba(255,255,255,0.95);
	color: #111;
}

.goalList {
	list-style: none;
	padding: 0;
	margin: 0;
	display: grid;
	gap: 12px;
}

.goalItem {
	display: grid;
	gap: 8px;
	padding: 12px;
	border-radius: 12px;
	background: rgba(255,255,255,0.08);
	border: 1px solid rgba(255,255,255,0.18);
}

.inlineForm {
	display: grid;
	gap: 10px;
	grid-template-columns: 1fr auto;
	align-items: center;
}

.goalMeta {
	display: flex;
	justify-content: space-between;
	align-items: center;
	font-weight: 700;
}

.goalActions {
	display: flex;
	gap: 8px;
}

.small {
	padding: 8px 12px;
	font-size: 0.9rem;
}
</style>
