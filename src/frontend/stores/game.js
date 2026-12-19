import { writable, get } from 'svelte/store';

export const activeGames = writable([ 
	{
		id: 1,
		type: 'chess',
		user: { name: 'John', uid: 123456 },
		state: {}
	},
	{
		id: 2,
		type: 'backgammon',
		user: { name: 'Alice', uid: 123456 },
		state: {
			board: new Int8Array([-2, 0, 0, 0, 0, 5, 0, 3, 0, 0, 0, -5, 5, 0, 0, 0, -3, 0, -5, 0, 0, 0, 0, 2]),
			color: 'black',
			onmove: 'white',
			dices: [6, 1],
			moves: [6, 1],
			played: [],
			opPlayed: [],
			off: [0, 0],
			bar: [0, 0]
		}
	},
	{
		id: 3,
		type: 'backgammon',
		user: { name: 'Bob', uid: 123456 },
		state: {
			board: new Int8Array([-2, 0, 0, 0, 0, 5, 0, 3, 0, 0, 0, -5, 5, 0, 0, 0, -3, 0, -5, 0, 0, 0, 0, 2]),
			color: 'white',
			onmove: 'white',
			dices: [6, 1],
			moves: [6, 1],
			played: [],
			opPlayed: [],
			off: [0, 0],
			bar: [0, 0]
		},

	},
	{
		id: 4,
		type: 'backgammon',
		user: { name: 'Pat', uid: 123456 },
		state: {
			board: new Int8Array([0, 3, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -2, 0, 0, 0, 0]),
			color: 'white',
			onmove: 'white',
			dices: [6, 1],
			moves: [6, 1],
			played: [],
			opPlayed: [],
			off: [1, 12],
			bar: [5, 1]
		},

	},
	{
		id: 5,
		type: 'backgammon',
		user: { name: 'Pat', uid: 123456 },
		state: {
			board: new Int8Array([0, 3, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -2, 0, 0, 0, 0]),
			color: 'white',
			onmove: 'white',
			dices: [6, 1],
			moves: [6, 1],
			played: [],
			opPlayed: [],
			off: [1, 12],
			bar: [5, 1]
		},

	},
	{
		id: 6,
		type: 'backgammon',
		user: { name: 'Pat', uid: 123456 },
		state: {
			board: new Int8Array([0, 3, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -2, 0, 0, 0, 0]),
			color: 'white',
			onmove: 'white',
			dices: [6, 1],
			moves: [6, 1],
			played: [],
			opPlayed: [],
			off: [1, 12],
			bar: [5, 1]
		},

	},
	{
		id: 7,
		type: 'backgammon',
		user: { name: 'Pat', uid: 123456 },
		state: {
			board: new Int8Array([-1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]),
			color: 'white',
			onmove: 'white',
			dices: [6, 1],
			moves: [6, 1],
			played: [],
			opPlayed: [],
			off: [14, 14],
			bar: [0, 0]
		},

	},
	{
		id: 8,
		type: 'backgammon',
		user: { name: 'Pat', uid: 123456 },
		state: {
			board: new Int8Array([2, 3, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -2, 0, 0, 0, 0]),
			color: 'white',
			onmove: 'white',
			dices: [6, 1],
			moves: [6, 1],
			played: [],
			opPlayed: [],
			off: [4, 12],
			bar: [0, 1]
		},

	},
	{
		id: 9,
		type: 'backgammon',
		user: { name: 'Pat', uid: 123456 },
		state: {
			board: new Int8Array([5, 3, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -2, 0, 0, 0, 0]),
			color: 'white',
			onmove: 'white',
			dices: [6, 1],
			moves: [6, 1],
			played: [],
			opPlayed: [],
			off: [1, 12],
			bar: [0, 1]
		},

	}

]);

export const selectedGame = writable(null); 