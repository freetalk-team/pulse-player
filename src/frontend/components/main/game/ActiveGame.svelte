<script>

import CanvasView from "./CanvasView.svelte";


</script>

<div class="h-full w-full min-w-0 p-4 flex flex-col">

	<h1 class="text-pulse-white/80 bg-pulse-white/5 font-black tracking-wider rounded-xl p-4 text-3xl">
		<i class="fa-solid fa-dice mr-4"></i>
		Backgammon
	</h1>

	<div id="wrapper" class="w-full flex-1 min-h-0 mt-4">
		<CanvasView />
	</div>

</div>