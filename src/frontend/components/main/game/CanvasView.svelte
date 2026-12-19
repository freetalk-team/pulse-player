<script>

import { onMount, tick } from 'svelte';

import { sleep } from '../../../utils/sleep';
import { selectedGame } from '../../../stores/game';
import { ChessBoard, BackgammonBoard } from './board.js';

let container;
let canvas;

let containerWidth = 0;
let containerHeight = 0;

let canvasWidth = 0;
let canvasHeight = 0;

let ctx;
let boards = {};

const ratios = {
	'chess': ChessBoard.ratio,
	'backgammon': BackgammonBoard.ratio
};

// $: [aspectW, aspectH] = $activeGame.type === 'backgammon'
// 	? [4, 3]
// 	: [1, 1];

// $: ratio = aspectW / aspectH;
$: ratio = ratios[$selectedGame.type];

$: if (containerWidth > 0 && containerHeight > 0) {
	if (containerWidth / containerHeight > ratio) {
		canvasHeight = containerHeight;
		canvasWidth = containerHeight * ratio;
	} else {
		canvasWidth = containerWidth;
		canvasHeight = containerWidth / ratio;
	}
}

onMount(async () => {
	ctx = canvas.getContext('2d');

	// await tick();

	boards = {
		chess: new ChessBoard(ctx),
		backgammon: new BackgammonBoard(ctx)
	};

	const handleClick = async e => {

		const { id, type, state } = $selectedGame;
		const board = boards[type];

		const res = board.onClick(state, e.offsetX, e.offsetY);
		if (!res) return;

		const [ newState, move ] = res;
		
		selectedGame.update(game => ({ ...game, state: newState }));
		
		if (move) {
			// send move

			const [ state ] = await Promise.all([
				board.playAiMove(id, newState),
				sleep(5000)
			]);

			// console.debug('# AI response:', state);

			selectedGame.update(game => ({ ...game, state }));
		}
	};

	const unregisterClick = () => canvas.removeEventListener('click', handleClick);

	canvas.addEventListener('click', handleClick);

	const unsubscribeSelected = selectedGame.subscribe(game => {

		// console.debug('Selected game change:', game.type);

		const board = boards[game.type];

		board.draw(game.state);
	});

	return () => {
		unregisterClick();
		unsubscribeSelected();
	}
});

// Canvas resolution/display size changed
$: if (ctx && canvasWidth > 0 && canvasHeight > 0) {
	canvas.width = canvasWidth;
	canvas.height = canvasHeight;

	for (const board of Object.values(boards)) {
		board.resize(canvasWidth, canvasHeight);
	}

	draw();
}

// Game state/type changed
// $: if (ctx && boards[$selectedGame.type]) {
//     draw();
// }

function draw() {
	
	const board = boards[$selectedGame.type];
	if (!board) return;

	board.draw($selectedGame.state);
}

</script>

<div
	bind:this={container}
	bind:clientWidth={containerWidth}
	bind:clientHeight={containerHeight}
	class="container"
>
	<canvas
		bind:this={canvas}
		style:width="{canvasWidth}px"
		style:height="{canvasHeight}px"
	/>
</div>

<style>
	.container {
		width: 100%;
		height: 100%;
		position: relative;
		display: flex;
		justify-content: center;
		align-items: center;
		overflow: hidden;
	}

	canvas {
		display: block;
	}
</style>