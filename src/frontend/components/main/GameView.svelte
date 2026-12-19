<script>

import { selectedGame } from "../../stores/game";

import NewBoardGame from "./game/NewBoardGame.svelte";
import ActiveGame from "./game/ActiveGame.svelte";

</script>

{#if $selectedGame}
	<ActiveGame />
{:else}
	<NewBoardGame />
{/if}