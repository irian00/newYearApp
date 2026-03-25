<script lang="ts">
	type Category = '確率' | '推定' | '検定' | '回帰' | 'データ整理';

	type Question = {
		id: number;
		category: Category;
		prompt: string;
		choices: string[];
		answerIndex: number;
		explanation: string;
	};

	const STORAGE_KEY = 'kentei-study-progress-v1';

	const QUESTIONS: Question[] = [
		{
			id: 1,
			category: '確率',
			prompt: 'コインを2回投げるとき、表が1回だけ出る確率は？',
			choices: ['1/4', '1/2', '3/4', '1/8'],
			answerIndex: 1,
			explanation: '結果は HH, HT, TH, TT の4通り。表1回は HT と TH の2通りなので 2/4 = 1/2。'
		},
		{
			id: 2,
			category: 'データ整理',
			prompt: '外れ値の影響を受けにくい代表値はどれ？',
			choices: ['平均値', '中央値', '分散', '相関係数'],
			answerIndex: 1,
			explanation: '中央値はデータの順序位置で決まるため、極端な値の影響を受けにくい。'
		},
		{
			id: 3,
			category: '推定',
			prompt: '95%信頼区間の意味として最も適切なのは？',
			choices: [
				'母平均が95%の確率でこの区間に入る',
				'同じ方法で区間を多数作ると95%が母平均を含む',
				'標本平均の95%がこの範囲に入る',
				'95%の標本がこの区間になる'
			],
			answerIndex: 1,
			explanation:
				'頻度論の信頼区間は、手続きを繰り返したときの被覆率を表す。特定の1区間に確率を割り当てる解釈ではない。'
		},
		{
			id: 4,
			category: '検定',
			prompt: '有意水準5%で p値 = 0.03 のときの判断は？',
			choices: ['帰無仮説を棄却しない', '帰無仮説を棄却する', '必ず効果量が大きい', '検定不能'],
			answerIndex: 1,
			explanation: 'p値が有意水準より小さいので帰無仮説を棄却する。'
		},
		{
			id: 5,
			category: '回帰',
			prompt: '単回帰で決定係数 R² = 0.81 の意味は？',
			choices: [
				'誤差が81%減る',
				'説明変数が目的変数の変動の81%を説明している',
				'相関係数が0.81である',
				'81%の確率で予測が当たる'
			],
			answerIndex: 1,
			explanation: 'R² はモデルで説明できる分散の割合。単回帰では相関係数の2乗に対応。'
		},
		{
			id: 6,
			category: '確率',
			prompt: '確率変数Xの期待値 E[X] の説明として正しいのは？',
			choices: ['最頻値', '平均的な値の理論的中心', '最大値', '中央値'],
			answerIndex: 1,
			explanation: '期待値は長期的にみた平均に対応する理論的な中心値。'
		},
		{
			id: 7,
			category: '検定',
			prompt: '第一種の過誤はどれ？',
			choices: [
				'偽の帰無仮説を棄却しない',
				'真の帰無仮説を棄却する',
				'真の対立仮説を棄却する',
				'標本平均を誤って計算する'
			],
			answerIndex: 1,
			explanation: '第一種過誤は「本当は差がないのに差があると判定する」誤り。'
		},
		{
			id: 8,
			category: '推定',
			prompt: '標本サイズ n を大きくすると一般にどうなる？',
			choices: ['標準誤差が小さくなる', '標準誤差が大きくなる', '母分散が変化する', '必ずバイアスが増える'],
			answerIndex: 0,
			explanation: '標準誤差は概ね 1/√n に比例して小さくなる。'
		}
	];

	let selectedCategory: Category | 'すべて' = 'すべて';
	let questionCount = 5;
	let deck: Question[] = [];
	let index = 0;
	let selectedChoice: number | null = null;
	let submitted = false;
	let score = 0;
	let done = false;

	let totalAnswered = 0;
	let totalCorrect = 0;
	let streak = 0;
	let bestStreak = 0;

	const categories: (Category | 'すべて')[] = ['すべて', '確率', '推定', '検定', '回帰', 'データ整理'];

	function shuffle<T>(arr: T[]) {
		const copied = [...arr];
		for (let i = copied.length - 1; i > 0; i -= 1) {
			const j = Math.floor(Math.random() * (i + 1));
			[copied[i], copied[j]] = [copied[j], copied[i]];
		}
		return copied;
	}

	function startQuiz() {
		const pool =
			selectedCategory === 'すべて'
				? QUESTIONS
				: QUESTIONS.filter((q) => q.category === selectedCategory);
		const take = Math.min(questionCount, pool.length);

		deck = shuffle(pool).slice(0, take);
		index = 0;
		selectedChoice = null;
		submitted = false;
		score = 0;
		done = false;
	}

	function submitAnswer() {
		if (!currentQuestion || selectedChoice === null || submitted) return;
		submitted = true;

		const correct = selectedChoice === currentQuestion.answerIndex;
		totalAnswered += 1;

		if (correct) {
			score += 1;
			totalCorrect += 1;
			streak += 1;
			bestStreak = Math.max(bestStreak, streak);
		} else {
			streak = 0;
		}

		saveProgress();
	}

	function nextQuestion() {
		if (!submitted) return;
		if (index >= deck.length - 1) {
			done = true;
			return;
		}
		index += 1;
		selectedChoice = null;
		submitted = false;
	}

	function resetProgress() {
		totalAnswered = 0;
		totalCorrect = 0;
		streak = 0;
		bestStreak = 0;
		if (typeof localStorage !== 'undefined') {
			localStorage.removeItem(STORAGE_KEY);
		}
	}

	function saveProgress() {
		if (typeof localStorage === 'undefined') return;
		localStorage.setItem(
			STORAGE_KEY,
			JSON.stringify({
				totalAnswered,
				totalCorrect,
				streak,
				bestStreak
			})
		);
	}

	function loadProgress() {
		if (typeof localStorage === 'undefined') return;
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return;
		try {
			const parsed = JSON.parse(raw);
			totalAnswered = Number(parsed.totalAnswered) || 0;
			totalCorrect = Number(parsed.totalCorrect) || 0;
			streak = Number(parsed.streak) || 0;
			bestStreak = Number(parsed.bestStreak) || 0;
		} catch {
			localStorage.removeItem(STORAGE_KEY);
		}
	}

	let currentQuestion: Question | undefined;
	let progressPercent = 0;

	$: currentQuestion = deck[index];
	$: progressPercent = totalAnswered === 0 ? 0 : Math.round((totalCorrect / totalAnswered) * 100);

	loadProgress();
	startQuiz();
</script>

<main>
	<header class="hero">
		<h1>統計検定トレーニング</h1>
		<p>短い4択問題で、毎日コツコツ得点力を上げる学習アプリ。</p>
	</header>

	<section class="panel stats">
		<h2>学習ダッシュボード</h2>
		<div class="grid">
			<div>
				<p class="label">累計回答数</p>
				<p class="value">{totalAnswered}</p>
			</div>
			<div>
				<p class="label">正答率</p>
				<p class="value">{progressPercent}%</p>
			</div>
			<div>
				<p class="label">連続正解</p>
				<p class="value">{streak}</p>
			</div>
			<div>
				<p class="label">ベスト連続正解</p>
				<p class="value">{bestStreak}</p>
			</div>
		</div>
		<button class="ghost" on:click={resetProgress}>学習記録をリセット</button>
	</section>

	<section class="panel">
		<h2>出題設定</h2>
		<div class="controls">
			<label>
				カテゴリ
				<select bind:value={selectedCategory}>
					{#each categories as cat}
						<option value={cat}>{cat}</option>
					{/each}
				</select>
			</label>
			<label>
				問題数
				<select bind:value={questionCount}>
					<option value={3}>3問</option>
					<option value={5}>5問</option>
					<option value={8}>8問</option>
				</select>
			</label>
			<button class="primary" on:click={startQuiz}>この条件で開始</button>
		</div>
	</section>

	{#if currentQuestion && !done}
		<section class="panel quiz">
			<p class="meta">第 {index + 1} 問 / {deck.length} 問 ・ {currentQuestion.category}</p>
			<h3>{currentQuestion.prompt}</h3>

			<div class="choices">
				{#each currentQuestion.choices as choice, i}
					<button
						class="choice"
						class:selected={selectedChoice === i}
						class:correct={submitted && i === currentQuestion.answerIndex}
						class:wrong={submitted && selectedChoice === i && i !== currentQuestion.answerIndex}
						on:click={() => (selectedChoice = i)}
						disabled={submitted}
					>
						{choice}
					</button>
				{/each}
			</div>

			{#if submitted}
				<p class="resultText">
					{selectedChoice === currentQuestion.answerIndex ? '✅ 正解！' : '❌ 不正解'}
				</p>
				<p class="explain">{currentQuestion.explanation}</p>
				<button class="primary" on:click={nextQuestion}>次へ</button>
			{:else}
				<button class="primary" on:click={submitAnswer} disabled={selectedChoice === null}>回答する</button>
			{/if}
		</section>
	{/if}

	{#if done}
		<section class="panel finish">
			<h2>今回の結果</h2>
			<p class="score">{score} / {deck.length} 問 正解</p>
			<p class="comment">{score === deck.length ? '満点！この調子で過去問へ。' : '解説を読んでもう1セット挑戦しよう。'}</p>
			<button class="primary" on:click={startQuiz}>もう一度チャレンジ</button>
		</section>
	{/if}
</main>

<style>
	:global(body) {
		margin: 0;
		font-family: 'Inter', 'Noto Sans JP', system-ui, sans-serif;
		background: #0f172a;
		color: #e2e8f0;
	}

	main {
		max-width: 900px;
		margin: 0 auto;
		padding: 20px;
		display: grid;
		gap: 16px;
	}

	.hero h1 {
		margin: 0;
		font-size: clamp(1.7rem, 4vw, 2.4rem);
	}

	.hero p {
		opacity: 0.85;
	}

	.panel {
		background: #1e293b;
		border: 1px solid #334155;
		border-radius: 14px;
		padding: 16px;
	}

	h2,
	h3 {
		margin-top: 0;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
		gap: 12px;
	}

	.label {
		font-size: 0.82rem;
		opacity: 0.8;
		margin: 0;
	}

	.value {
		font-size: 1.4rem;
		font-weight: 700;
		margin: 4px 0 0;
	}

	.controls {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
		gap: 10px;
		align-items: end;
	}

	label {
		display: grid;
		gap: 6px;
		font-weight: 600;
	}

	select,
	button {
		font: inherit;
		border-radius: 10px;
		border: 1px solid #475569;
		padding: 10px 12px;
	}

	button {
		cursor: pointer;
	}

	button:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}

	.primary {
		background: #22c55e;
		color: #052e16;
		font-weight: 700;
	}

	.ghost {
		background: #334155;
		color: #e2e8f0;
		margin-top: 12px;
	}

	.meta {
		font-size: 0.9rem;
		opacity: 0.85;
	}

	.choices {
		display: grid;
		gap: 10px;
		margin: 14px 0;
	}

	.choice {
		text-align: left;
		background: #0f172a;
		color: #e2e8f0;
	}

	.choice.selected {
		outline: 2px solid #60a5fa;
	}

	.choice.correct {
		background: #14532d;
		border-color: #22c55e;
	}

	.choice.wrong {
		background: #7f1d1d;
		border-color: #ef4444;
	}

	.resultText {
		font-weight: 700;
	}

	.explain {
		background: #0f172a;
		padding: 10px;
		border-radius: 10px;
		line-height: 1.6;
	}

	.finish {
		text-align: center;
	}

	.score {
		font-size: 2rem;
		font-weight: 800;
	}
</style>
