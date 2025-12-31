<script lang="ts">
	let goal = '';
	let cheering = false;

	function startCheer() {
		if (!goal.trim()) return;
		cheering = true;

		// 8秒後に終了
		setTimeout(() => {
			cheering = false;
		}, 8000);
	}
</script>

<div class="container">
	{#if !cheering}
		<h1>今年の目標は？</h1>

		<input
			type="text"
			bind:value={goal}
			placeholder="例：エンジニアとして就職する"
		/>

		<button on:click={startCheer}>応援して！</button>
	{/if}

	{#if cheering}
		<div class="cheer">
			<div class="bg"></div>

			<div class="message">
				<h2>🔥 {goal} 🔥</h2>
				<p>あなたなら絶対できる！！！</p>
			</div>

			<div class="confetti">
				{#each Array(80) as _, i}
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
	flex-direction: column;
	background: linear-gradient(135deg, #020024, #090979, #00d4ff);
	color: white;
	font-family: system-ui;
}

h1 {
	font-size: 3rem;
	margin-bottom: 1rem;
}

input {
	padding: 1rem;
	font-size: 1.2rem;
	border-radius: 8px;
	border: none;
	width: 300px;
	margin-bottom: 1rem;
}

button {
	padding: 1rem 2rem;
	font-size: 1.2rem;
	border: none;
	border-radius: 10px;
	background: linear-gradient(45deg, #ff0080, #ff8c00);
	color: white;
	cursor: pointer;
	transition: transform 0.2s;
}

button:hover {
	transform: scale(1.1);
}

/* 応援画面 */

.cheer {
	position: fixed;
	inset: 0;
	overflow: hidden;
	display: flex;
	justify-content: center;
	align-items: center;
	z-index: 10;
}

.bg {
	position: absolute;
	inset: 0;
	background: radial-gradient(circle at center, #ff0080, #000);
	animation: pulse 1s infinite alternate;
}

.message {
	position: relative;
	text-align: center;
	z-index: 2;
	animation: zoom 1s ease-out;
}

.message h2 {
	font-size: 3rem;
}

.message p {
	font-size: 2rem;
	color: #ffd700;
}

/* 紙吹雪 */
.confetti span {
	position: absolute;
	width: 10px;
	height: 20px;
	background: hsl(calc(var(--i) * 10), 100%, 60%);
	left: calc(var(--i) * 1.25%);
	top: -20px;
	animation: fall 3s linear infinite;
	animation-delay: calc(var(--i) * 0.05s);
}

/* Animations */

@keyframes fall {
	to {
		transform: translateY(120vh) rotate(720deg);
	}
}

@keyframes pulse {
	from { opacity: 0.7; }
	to { opacity: 1; }
}

@keyframes zoom {
	from {
		transform: scale(0.2);
		opacity: 0;
	}
	to {
		transform: scale(1);
		opacity: 1;
	}
}
</style>
