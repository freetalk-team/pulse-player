<script>


import Radio from '../../ui/controls/RadioIcon.svelte';

const gameTypeOptions = [
	{ value: 'chess', label: 'Chess', icon: 'fa-solid fa-chess' },
	{ value: 'backgammon', label: 'Backgammon', icon: 'fa-solid fa-dice' }
];

const opponentOptions = [
	{ value: 'ai', label: 'AI Computer', icon: 'fa-solid fa-robot' },
	{ value: 'human', label: 'Human Player', icon: 'fa-solid fa-user-group' }
];

const colorOptions = [
	{ value: 'white', label: 'White', icon: 'fa-regular fa-square' },
	{ value: 'black', label: 'Black', icon: 'fa-solid fa-square' }
];

const humanMethodOptions = [
	{ value: 'announce', label: 'Public Room', icon: 'fa-solid fa-bullhorn' },
	{ value: 'invite', label: 'Invite Friend', icon: 'fa-solid fa-envelope-open-text' }
];

  // Game setup state using Svelte 5 state runes
let gameType = $state('chess');
let opponent = $state('ai');
let color = $state('white');
let humanOption = $state('announce');
let selectedUser = $state('');

  // Mock list of users for invitation
const users = [
	{ id: 1, name: 'Alice' },
	{ id: 2, name: 'Bob' },
	{ id: 3, name: 'Charlie' }
];

function handleSubmit(e) {
	e.preventDefault();
	
	const gameConfig = {
		gameType,
		opponent,
		color,
		...(opponent === 'human' && {
			humanOption,
			invitedUser: humanOption === 'invite' ? selectedUser : null
		})
	};

	console.log('Starting game with config:', gameConfig);
	// Add your matchmaking or game initialization logic here
}

</script>

<div class="flex flex-col overflow-hidden h-full">

	<h1 class="text-pulse-white/80 bg-pulse-white/5 font-black tracking-wider rounded-xl p-4 text-3xl m-4">
		<i class="fa-solid fa-chess-board mr-4"></i>
		Board games
	</h1>


	<div class="w-full p-6 overflow-hidden h-full auto-hide-scrollbar">

		<div class="mx-auto my-8 max-w-3xl panel py-8 px-12">
			<h1 class="text-2xl font-bold mb-6">Start a New Game</h1>

			<form onsubmit={handleSubmit} class="space-y-6">

				<div class="space-y-4">
					<span class="text-sm font-semibold mb-6">Select Game</span>
					<Radio name="gameType" options={gameTypeOptions} bind:group={gameType} />
				</div>

				<!-- Opponent -->
				<div class="space-y-2">
					<span class="text-sm font-semibold text-slate-700">Opponent</span>
					<Radio name="opponent" options={opponentOptions} bind:group={opponent} />
				</div>

				<!-- Color -->
				<div class="space-y-2">
					<span class="text-sm font-semibold text-slate-700">Your Color</span>
					<Radio name="color" options={colorOptions} bind:group={color} />
				</div>


			<!-- Conditional Human Options Panel -->
			{#if opponent === 'human'}
				<div class="rounded-lg p-4 border-l-4 border-indigo-500 space-y-4">
					<div class="space-y-2">
						<span class="text-sm font-semibold text-slate-700">Matchmaking Method</span>
						<Radio name="humanOption" options={humanMethodOptions} bind:group={humanOption} />
					</div>


					{#if humanOption === 'invite'}
					<div class="flex flex-col gap-2">
						<label for="user-select" class="text-sm font-semibold text-slate-700">Select User</label>
						<select 
						id="user-select" 
						bind:value={selectedUser} 
						required
						class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition"
						>
						<option value="" disabled>Choose a friend...</option>
						{#each users as user}
							<option value={user.id}>{user.name}</option>
						{/each}
						</select>
					</div>
					{/if}
			</div>
			{/if}

			<!-- Submit Button -->
			<button 
			type="submit" 
			class="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition"
			>
			Launch Game
			</button>
			</form>
		</div>
	</div>

</div>
