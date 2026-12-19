<script>

import { activeGames, selectedGame } from "../../stores/game";

import List from '../ui/ListFlex.svelte';
import GameItem from "./game/GameItem.svelte";


let selected = 'board';

function selectView(view) {
	selected = view;
	selectedGame.set(null);
}

function selectGame(item) {
	selected = null;
	selectedGame.set(item);
}

</script>


<div class="group/item item"
	class:selected={selected == 'board'}
	on:click={() => selectView('board')}
>
	<div class="icon">
		<i class="fa-solid fa-chess-board text-stone-500"></i>
	</div>
	<h2>
		Board
	</h2>
</div>

<div class="group/item item"
	class:selected={selected == 'card'}
	on:click={() => selectView('card')}
>
	<div class="icon">
		<i class="fa-solid fa-diamond text-emerald-500"></i>
	</div>
	<h2>
		Card
	</h2>
</div>

<List 
	ItemComponent={GameItem}
	title="Games"
	icon="fa-gamepad"
	iconColor="text-violet-300"
	items={activeGames}
	hideEmpty={true}
	onSelect={selectGame}
	selectedItem={$selectedGame}
	visibleItems=20
/>