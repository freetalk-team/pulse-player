import '../../common/object';
import md5 from './md5';

// import weightsUrl from './data/gnubg.wd?url';
import weights from './data/gnubg.wd?binary';


function init() {

	class Reader {

		static LE = true;

		#buf;
		#p = 0;

		constructor(buffer) {
			this.#buf = new DataView(buffer);

			// this.#buf = new DataView(
			// 	buffer.buffer ?? buffer,
			// 	buffer.byteOffset ?? 0,
			// 	buffer.byteLength
			// );
		}

		readInt32() {
			const v = this.#buf.getInt32(this.#p, Reader.LE);
			this.#p += 4;
			return v;
		}

		readUint32() {
			const v = this.#buf.getUint32(this.#p, Reader.LE);
			this.#p += 4;
			return v;
		}

		readFloat32() {
			const v = this.#buf.getFloat32(this.#p, Reader.LE);
			this.#p += 4;
			return v;
		}

		readFloat32Array(n) {


			n *= 4;

			const buffer = this.#buf.buffer.slice(this.#p, this.#p + n);
			const a = new Float32Array(buffer);

			this.#p += n;

			return a;
		}

		skip(n) {
			this.#p += n;
		}
	}


	const reader = new Reader(weights);

	EvalInitialise(reader);
}

function createGame() {

	const PLAYER_HUMAN = 0
		, PLAYER_GNU = 1;

	class Game {

		#id;
		#state;
		#ap = [ initPlayer(PLAYER_HUMAN), initPlayer(PLAYER_GNU) ];

		get turn() { return this.#state.fTurn ? 'AI' : 'HUMAN'; }

		init(id, state) {
			
			if (id != this.#id) {
				this.reset(state);

				this.#id = id;
			}
			else {
				// apply played moves
                this.#printBoard();

				console.debug(this.turn, 'Applying moves:', state.played);

				for (const m of state.played)
					this.#move([m.from, m.to]);

				this.#printBoard();
				this.switchTurn();
			}
			
		}

		switchTurn() {
			const current = this.#state.fTurn;
			this.#state.fTurn = 1 - current;

			console.debug('AI switch turn', current, '=>', this.turn);
		}

		// move(dicesOrMove, ai=false) {

		// 	if (ai) return aiMove(this.#state, dicesOrMove);

		// 	move(this.#state, dicesOrMove);
		// }

		play(dices) {

			const ms = this.#state;
			const ap = this.#ap;

			const ci = initCubeInfo();
			const ml = initMoveList();

			GetMatchStateCubeInfo(ci, ms);

			const ec = ap[ms.fTurn].esChequer.ec;
			const aamf = ap[ms.fTurn].aamf;
			
			FindnSaveBestMoves(ml, dices[0], dices[1], ms.anBoard, null, 0, ci, ec, aamf);

			console.debug(this.turn, 'Moves:', ml.cMoves, 'Best move:', ml.iMoveBest, 'dices:', dices);

            let moves;

			if (ml.amMoves) {

                const allmoves = ml.amMoves.slice(0, ml.cMoves);

                // moves.map(i => console.debug('##', Array.from(i.anMove), i.rScore, i.rScore2));


                const best = allmoves[ml.iMoveBest];
                // console.debug(best);

                moves = Array.from(best.anMove.slice(0, best.cMoves * 2))
                    .flatMap((_, i, a) => i % 2 ? [] : [a.slice(i, i + 2)]);

                console.debug('AI move', moves.map(i => `${i[0]}/${i[1]}`));

                for (const m of moves) 
                    this.#move(m);


                this.#printBoard();
            }
            else {
                moves = [];
            }

			this.switchTurn();

			return moves;
		}

		reset(state) {
			const ms = initMatchState();

			// if (color)
			// 	ms.fTurn = color == 'black' ? 0 : 1;

			ms.fTurn = 1;

			const x = ms.anBoard[0];
			const o = ms.anBoard[1];

			x.fill(0);
			o.fill(0);

			const { board, bar } = state;

			x[24] = bar[0];
			o[24] = bar[1];

			for (let i = 0; i < 24; ++i) {
				if (board[i] > 0)      x[i] = board[i];
				else if (board[i] < 0) o[23 - i] = -board[i];
			}
			
			this.#state = ms;
			this.#printBoard();
		}

		#move([from, to]) {
			const ms = this.#state;

			const anBoard = ms.anBoard[ms.fTurn];
			const anBoardOpp = ms.anBoard[1 - ms.fTurn];

			anBoard[from]--;
			anBoard[to]++;

			if (anBoardOpp[23 - to]) {
				anBoardOpp[23 - to] = 0;
				anBoardOpp[24]++;
			}
		}

		#printBoard() {
			printBoard(this.#state.anBoard);
		}
	}

	return new Game;

	function initPlayer(pt) {

		return { name: pt == PLAYER_GNU ? 'gnubg' : 'user', pt, 
			esChequer: initEvalSetup(), esCube: initEvalSetup(),
			aamf: initMoveFilter()
		};

	}
}

const MoveType = {
	MOVE_GAMEINFO: 0,
	MOVE_NORMAL: 1,
	MOVE_DOUBLE: 2,
	MOVE_TAKE: 3,
	MOVE_DROP: 4,
	MOVE_RESIGN: 5,
	MOVE_SETBOARD: 6,
	MOVE_SETDICE: 7,
	MOVE_SETCUBEVAL: 8,
	MOVE_SETCUBEPOS: 9
}

const GameState = {
	GAME_NONE: 0, 
	GAME_PLAYING: 1, 
	GAME_OVER: 2,
	GAME_RESIGNED: 3, 
	GAME_DROP: 4
}

const EvalType = {
    EVAL_NONE: 0, 
	EVAL_EVAL: 1, 
	EVAL_ROLLOUT: 2
};

const CMark = {
    CMARK_NONE: 0,
    CMARK_ROLLOUT: 1
}

const LuckType = {
    LUCK_VERYBAD: 0, 
	LUCK_BAD: 1, 
	LUCK_NONE: 2, 
	LUCK_GOOD: 3, 
	LUCK_VERYGOOD: 4
}

const PositionClass = {
	CLASS_OVER: 0,             /* Game already finished */
    CLASS_HYPERGAMMON1: 1,         /* hypergammon with 1 chequers */
    CLASS_HYPERGAMMON2: 2,         /* hypergammon with 2 chequers */
    CLASS_HYPERGAMMON3: 3,         /* hypergammon with 3 chequers */
    CLASS_BEAROFF2: 4,             /* Two-sided bearoff database (in memory) */
    CLASS_BEAROFF_TS: 5,           /* Two-sided bearoff database (on disk) */
    CLASS_BEAROFF1: 6,             /* One-sided bearoff database (in memory) */
    CLASS_BEAROFF_OS: 7,           /* One-sided bearoff database /on disk) */
    CLASS_RACE: 8,                 /* Race neural network */
    CLASS_CRASHED: 9,              /* Contact, one side has less than 7 active checkers */
    CLASS_CONTACT: 10   
}

const NNStateType = {
    NNSTATE_NONE: -1,
    NNSTATE_INCREMENTAL: 0,
    NNSTATE_DONE: 1
} 

const MetIndeces = {
	DP: 0, NDW: 0, DTW: 1, NDWG: 1, NDWB: 2, DTWG: 3, DTWB: 4,
	/* player 0 loses, first cube value */
	NDL: 5, DTL: 6, NDLG: 6, NDLB: 7, DTLG: 8, DTLB: 9,
	/* player 0 wins, 2nd cube value */
	DPP0: 10, DTWP0: 11, NDWBP0: 12, DTWGP0: 13, DTWBP0: 14,
	/* player 0 loses, 2nd cube value */
	NDLP0: 15, DTLP0: 16, NDLBP0: 17, DTLGP0: 18, DTLBP0: 19,
	/* player 0 wins, 3rd cube value */
	DPP1: 20, DTWP1: 21, NDWBP1: 22, DTWGP1: 23, DTWBP1: 24,
	/* player 0 loses, 3rd cube value */
	NDLP1: 25, DTLP1: 26, NDLBP1: 27, DTLGP1: 28, DTLBP1: 29
};

const VARIATION_STANDARD = 0
	, VARIATION_NACKGAMMON = 1
	, VARIATION_HYPERGAMMON_1 = 2
	, VARIATION_HYPERGAMMON_2 = 3
	, VARIATION_HYPERGAMMON_3 = 4

	, BEAROFF_HYPERGAMMON = 3

	, MAX_CUBE = 1 << 12
	, NUM_OUTPUTS = 5
	, NUM_ROLLOUT_OUTPUTS = 7
	, MAX_FILTER_PLIES = 4
	, OUTPUT_EQUITY = 5
	, OUTPUT_CUBEFUL_EQUITY = 6

	, RI_OFF = 92
	, RI_NCROSS = 92 + 14
	, HALF_RACE_INPUTS = RI_NCROSS + 1
	/* n - number of checkers off
     * 
     * off1 -  1         n >= 5
     * n/5       otherwise
     * 
     * off2 -  1         n >= 10
     * (n-5)/5   n < 5 < 10
     * 0         otherwise
     * 
     * off3 -  (n-10)/5  n > 10
     * 0         otherwise
     */

    , I_OFF1 = 0, I_OFF2 = 1, I_OFF3 = 2

    /* Minimum number of pips required to break contact.
     * 
     * For each checker x, N(x) is checker location,
     * C(x) is max({forall o : N(x) - N(o)}, 0)
     * 
     * Break Contact : (sum over x of C(x)) / 152
     * 
     * 152 is dgree of contact of start position.
     */
    , I_BREAK_CONTACT = 3

    /* Location of back checker (Normalized to [01])
     */
    , I_BACK_CHEQUER = 4

    /* Location of most backward anchor.  (Normalized to [01])
     */
    , I_BACK_ANCHOR = 5

    /* Forward anchor in opponents home.
     * 
     * Normalized in the following way:  If there is an anchor in opponents
     * home at point k (1 <= k <= 6), value is k/6. Otherwise, if there is an
     * anchor in points (7 <= k <= 12), take k/6 as well. Otherwise set to 2.
     * 
     * This is an attempt for some continuity, since a 0 would be the "same" as
     * a forward anchor at the bar.
     */
    , I_FORWARD_ANCHOR = 6

    /* Average number of pips opponent loses from hits.
     * 
     * Some heuristics are required to estimate it, since we have no idea what
     * the best move actually is.
     * 
     * 1. If board is weak (less than 3 anchors), don't consider hitting on
     * points 22 and 23.
     * 2. Don't break anchors inside home to hit.
     */
    , I_PIPLOSS = 7

    /* Number of rolls that hit at least one checker.
     */
    , I_P1 = 8

    /* Number of rolls that hit at least two checkers.
     */
    , I_P2 = 9

    /* How many rolls permit the back checker to escape (Normalized to [01])
     */
    , I_BACKESCAPES = 10

    /* Maximum containment of opponent checkers, from our points 9 to op back 
     * checker.
     * 
     * Value is (1 - n/36), where n is number of rolls to escape.
     */
    , I_ACONTAIN = 11

    /* Above squared */
    , I_ACONTAIN2 = 12

    /* Maximum containment, from our point 9 to home.
     * Value is (1 - n/36), where n is number of rolls to escape.
     */
    , I_CONTAIN = 13

    /* Above squared */
    , I_CONTAIN2 = 14

    /* For all checkers out of home, 
     * sum (Number of rolls that let x escape * distance from home)
     * 
     * Normalized by dividing by 3600.
     */
    , I_MOBILITY = 15

    /* One sided moment.
     * Let A be the point of weighted average: 
     * A = sum of N(x) for all x) / nCheckers.
     * 
     * Then for all x : A < N(x), M = (average (N(X) - A)^2)
     * 
     * Diveded by 400 to normalize. 
     */
    , I_MOMENT2 = 16

    /* Average number of pips lost when on the bar.
     * Normalized to [01]
     */
    , I_ENTER = 17

    /* Probablity of one checker not entering from bar.
     * 1 - (1 - n/6)^2, where n is number of closed points in op home.
     */
    , I_ENTER2 = 18
    , I_TIMING = 19
    , I_BACKBONE = 20
    , I_BACKG = 21
    , I_BACKG1 = 22
    , I_FREEPIP = 23
    , I_BACKRESCAPES = 24
	, MORE_INPUTS = 25

	, MINPPERPOINT = 4
	, NUM_INPUTS = (25 * MINPPERPOINT + MORE_INPUTS) * 2
	, NUM_RACE_INPUTS = HALF_RACE_INPUTS * 2 
	, NUM_PRUNING_INPUTS = 25 * MINPPERPOINT * 2

	, OUTPUT_WIN = 0
	, OUTPUT_WINGAMMON = 1
	, OUTPUT_LOSEGAMMON = 3
	, OUTPUT_WINBACKGAMMON = 2
	, OUTPUT_LOSEBACKGAMMON = 4

	, MIN_PRUNE_MOVES = 5
	, MAX_PRUNE_MOVES = MIN_PRUNE_MOVES + 11
	, MAX_INCOMPLETE_MOVES = 3875

	, RBG_NPROBS = 5

	, UB4MAXVAL = 0xffffffff

	, CACHE_SIZE_DEFAULT = 19

	/* gammon possible by side on roll */
	, G_POSSIBLE = 0x1
    /* backgammon possible by side on roll */
	, BG_POSSIBLE = 0x2
    /* gammon possible by side not on roll */
	, OG_POSSIBLE = 0x4
    /* backgammon possible by side not on roll */
	, OBG_POSSIBLE = 0x8
	;

const CLASS_PERFECT = PositionClass.CLASS_BEAROFF_TS;
const CLASS_GOOD = PositionClass.CLASS_BEAROFF_OS;


const inpvec = [
    new Float32Array([0.0, 0.0, 0.0, 0.0]),
    new Float32Array([1.0, 0.0, 0.0, 0.0]),
	new Float32Array([0.0, 1.0, 0.0, 0.0]),
	new Float32Array([0.0, 0.0, 1.0, 0.0]),
	new Float32Array([0.0, 0.0, 1.0, 0.5]),
	new Float32Array([0.0, 0.0, 1.0, 1.0]),
	new Float32Array([0.0, 0.0, 1.0, 1.5]),
	new Float32Array([0.0, 0.0, 1.0, 2.0]),
	new Float32Array([0.0, 0.0, 1.0, 2.5]),
	new Float32Array([0.0, 0.0, 1.0, 3.0]),
	new Float32Array([0.0, 0.0, 1.0, 3.5]),
	new Float32Array([0.0, 0.0, 1.0, 4.0]),
	new Float32Array([0.0, 0.0, 1.0, 4.5]),
	new Float32Array([0.0, 0.0, 1.0, 5.0]),
	new Float32Array([0.0, 0.0, 1.0, 5.5]),
	new Float32Array([0.0, 0.0, 1.0, 6.0])
];

const inpvecb = [
	new Float32Array([0.0, 0.0, 0.0, 0.0]),
	new Float32Array([1.0, 0.0, 0.0, 0.0]),
	new Float32Array([1.0, 1.0, 0.0, 0.0]),
	new Float32Array([1.0, 1.0, 1.0, 0.0]),
	new Float32Array([1.0, 1.0, 1.0, 0.5]),
	new Float32Array([1.0, 1.0, 1.0, 1.0]),
	new Float32Array([1.0, 1.0, 1.0, 1.5]),
	new Float32Array([1.0, 1.0, 1.0, 2.0]),
	new Float32Array([1.0, 1.0, 1.0, 2.5]),
	new Float32Array([1.0, 1.0, 1.0, 3.0]),
	new Float32Array([1.0, 1.0, 1.0, 3.5]),
	new Float32Array([1.0, 1.0, 1.0, 4.0]),
	new Float32Array([1.0, 1.0, 1.0, 4.5]),
	new Float32Array([1.0, 1.0, 1.0, 5.0]),
	new Float32Array([1.0, 1.0, 1.0, 5.5]),
	new Float32Array([1.0, 1.0, 1.0, 6.0])
];

function baseInputs(anBoard, arInput) {
    let j, i;

    for (j = 0; j < 2; ++j) {
        let afInput = arInput.subarray(j * 25 * 4);
        const board = anBoard[j];

        /* Points */
        for (i = 0; i < 24; i++) {
            const nc = board[i];

            afInput[i * 4 + 0] = inpvec[nc][0];
            afInput[i * 4 + 1] = inpvec[nc][1];
            afInput[i * 4 + 2] = inpvec[nc][2];
            afInput[i * 4 + 3] = inpvec[nc][3];
        }

        /* Bar */
        {
            const nc = board[24];

            afInput[24 * 4 + 0] = inpvecb[nc][0];
            afInput[24 * 4 + 1] = inpvecb[nc][1];
            afInput[24 * 4 + 2] = inpvecb[nc][2];
            afInput[24 * 4 + 3] = inpvecb[nc][3];
        }
    }
}

function PositionBearoff(anBoard, nPoints, nChequers) {
    let i, fBits, j;

    for (j = nPoints - 1, i = 0; i < nPoints; i++)
        j += anBoard[i];

    fBits = 1 << j;

    for (i = 0; i < nPoints - 1; i++) {
        j -= anBoard[i] + 1;
        fBits |= (1 << j);
    }

    return PositionF(fBits, nChequers + nPoints, nPoints);
}

function PositionKey(anBoard, anpBoard) {


	for (let i = 0, j = 0; i < 3; i++, j += 8) {
		anpBoard[i] = anBoard[1][j] + (anBoard[1][j + 1] << 4)
			+ (anBoard[1][j + 2] << 8) + (anBoard[1][j + 3] << 12)
			+ (anBoard[1][j + 4] << 16) + (anBoard[1][j + 5] << 20)
			+ (anBoard[1][j + 6] << 24) + (anBoard[1][j + 7] << 28);
		anpBoard[i + 3] = anBoard[0][j] + (anBoard[0][j + 1] << 4)
			+ (anBoard[0][j + 2] << 8) + (anBoard[0][j + 3] << 12)
			+ (anBoard[0][j + 4] << 16) + (anBoard[0][j + 5] << 20)
			+ (anBoard[0][j + 6] << 24) + (anBoard[0][j + 7] << 28);
	}
	anpBoard[6] = anBoard[0][24] + (anBoard[1][24] << 4);

}

function PositionFromKey(anBoard, anpBoard) {

	for (let i = 0, j = 0; i < 3; i++, j += 8) {
		anBoard[1][j] = anpBoard[i] & 0x0f;
		anBoard[1][j + 1] = (anpBoard[i] >> 4) & 0x0f;
		anBoard[1][j + 2] = (anpBoard[i] >> 8) & 0x0f;
		anBoard[1][j + 3] = (anpBoard[i] >> 12) & 0x0f;
		anBoard[1][j + 4] = (anpBoard[i] >> 16) & 0x0f;
		anBoard[1][j + 5] = (anpBoard[i] >> 20) & 0x0f;
		anBoard[1][j + 6] = (anpBoard[i] >> 24) & 0x0f;
		anBoard[1][j + 7] = (anpBoard[i] >> 28) & 0x0f;

		anBoard[0][j] = anpBoard[i + 3] & 0x0f;
		anBoard[0][j + 1] = (anpBoard[i + 3] >> 4) & 0x0f;
		anBoard[0][j + 2] = (anpBoard[i + 3] >> 8) & 0x0f;
		anBoard[0][j + 3] = (anpBoard[i + 3] >> 12) & 0x0f;
		anBoard[0][j + 4] = (anpBoard[i + 3] >> 16) & 0x0f;
		anBoard[0][j + 5] = (anpBoard[i + 3] >> 20) & 0x0f;
		anBoard[0][j + 6] = (anpBoard[i + 3] >> 24) & 0x0f;
		anBoard[0][j + 7] = (anpBoard[i + 3] >> 28) & 0x0f;
	}
	anBoard[0][24] = anpBoard[6] & 0x0f;
	anBoard[1][24] = (anpBoard[6] >> 4) & 0x0f;
}

function PositionFromKeySwapped(anBoard, key) {
	const anpBoard = key;

	for (let i = 0, j = 0; i < 3; i++, j += 8) {
		anBoard[0][j] = anpBoard[i] & 0x0f;
		anBoard[0][j + 1] = (anpBoard[i] >> 4) & 0x0f;
		anBoard[0][j + 2] = (anpBoard[i] >> 8) & 0x0f;
		anBoard[0][j + 3] = (anpBoard[i] >> 12) & 0x0f;
		anBoard[0][j + 4] = (anpBoard[i] >> 16) & 0x0f;
		anBoard[0][j + 5] = (anpBoard[i] >> 20) & 0x0f;
		anBoard[0][j + 6] = (anpBoard[i] >> 24) & 0x0f;
		anBoard[0][j + 7] = (anpBoard[i] >> 28) & 0x0f;

		anBoard[1][j] = anpBoard[i + 3] & 0x0f;
		anBoard[1][j + 1] = (anpBoard[i + 3] >> 4) & 0x0f;
		anBoard[1][j + 2] = (anpBoard[i + 3] >> 8) & 0x0f;
		anBoard[1][j + 3] = (anpBoard[i + 3] >> 12) & 0x0f;
		anBoard[1][j + 4] = (anpBoard[i + 3] >> 16) & 0x0f;
		anBoard[1][j + 5] = (anpBoard[i + 3] >> 20) & 0x0f;
		anBoard[1][j + 6] = (anpBoard[i + 3] >> 24) & 0x0f;
		anBoard[1][j + 7] = (anpBoard[i + 3] >> 28) & 0x0f;
	}
	anBoard[1][24] = anpBoard[6] & 0x0f;
	anBoard[0][24] = (anpBoard[6] >> 4) & 0x0f;
}

function EqualKeys(k1, k2) {
	return (k1[0]==k2[0]&&k1[1]==k2[1]&&k1[2]==k2[2]&&k1[3]==k2[3]&&k1[4]==k2[4]&&k1[5]==k2[5]&&k1[6]==k2[6]);
}

const MAX_N = 40;
const MAX_R = 2;

const anCombination = new Array(MAX_N);

let fCalculated = false;

function InitCombination() {
    let i, j;

    for (i = 0; i < MAX_N; i++) {
		anCombination[i] = new Uint32Array(MAX_R);
        anCombination[i][0] = i + 1;
	}

    for (j = 1; j < MAX_R; j++)
        anCombination[0][j] = 0;

    for (i = 1; i < MAX_N; i++)
        for (j = 1; j < MAX_R; j++)
            anCombination[i][j] = anCombination[i - 1][j - 1] + anCombination[i - 1][j];

    fCalculated = true;
}

function Combination(n, r) {
    // g_assert(n <= MAX_N && r <= MAX_R);

    if (!fCalculated)
        InitCombination();

    return anCombination[n - 1][r - 1];
}

function PositionF(fBits, n, r) {
    if (n == r)
        return 0;

    return (fBits & (1 << (n - 1))) ? Combination(n - 1, r) +
        PositionF(fBits, n - 1, r - 1) : PositionF(fBits, n - 1, r);
}

function PositionIndex(g, anBoard) {
    let i, fBits;
    let j = g - 1;

    for (i = 0; i < g; i++)
        j += anBoard[i];

    fBits = 1 << j;

    for (i = 0; i < g - 1; i++) {
        j -= anBoard[i] + 1;
        fBits |= (1 << j);
    }

    /* FIXME: 15 should be replaced by nChequers, but the function is
     * only called from bearoffgammon, so this should be fine. */
    return PositionF(fBits, 15, g);
}


const BearoffType = {
    BEAROFF_INVALID: 0,
    BEAROFF_ONESIDED: 1,
    BEAROFF_TWOSIDED: 2,
    BEAROFF_HYPERGAMMON: 3
};

function BearoffDist(bc, nPosID, arProb, arGammonProb, ar, ausProb, ausGammonProb) {

	if (!bc) return -1;
	if (!(bc.bt == BearoffType.BEAROFF_ONESIDED)) -1;

	if (bc.fND)
		return ReadBearoffOneSidedND(bc, nPosID, arProb, arGammonProb, ar, ausProb, ausGammonProb);

	return ReadBearoffOneSidedExact(bc, nPosID, arProb, arGammonProb, ar, ausProb, ausGammonProb);
}

function isBearoff(bc, anBoard)
{
    let i, nOppBack, nBack;
    let n = 0, nOpp = 0;

    if (!bc)
        return false;

    for (nOppBack = 24; nOppBack > 0; nOppBack--) {
        if (anBoard[0][nOppBack])
            break;
    }
    for (nBack = 24; nBack > 0; nBack--) {
        if (anBoard[1][nBack])
            break;
    }
    if (!anBoard[0][nOppBack] || !anBoard[1][nBack])
        /* the game is over */
        return false;

    if ((nBack + nOppBack > 22) && !(bc.bt == BearoffType.BEAROFF_HYPERGAMMON))
        /* contact position */
        return false;

    for (i = 0; i <= nOppBack; ++i)
        nOpp += anBoard[0][i];

    for (i = 0; i <= nBack; ++i)
        n += anBoard[1][i];

    return (n <= bc.nChequers && nOpp <= bc.nChequers && nBack < bc.nPoints && nOppBack < bc.nPoints);
}

const ya1 = [
    new Int32Array([36, 0, 0, 0, 0]),
    new Int32Array([36, 0, 0, 0, 0]),
    new Int32Array([6, 1080, 0, 0, 0]),
    new Int32Array([6, 1080, 0, 0, 0]),
    new Int32Array([0, 396, 32400, 0, 0]),
    new Int32Array([0, 396, 32400, 0, 0]),
];

const ya2 = [
    new Int32Array([36, 0, 0, 0, 0]),
    new Int32Array([26, 360, 0, 0, 0]),
    new Int32Array([5, 1116, 0, 0, 0]),
    new Int32Array([5, 596, 18720, 0, 0]),
    new Int32Array([0, 335, 33596, 36000, 0]),
    new Int32Array([0, 235, 17666, 739080, 0]),
];

const ya3 = [
    new Int32Array([36, 0, 0, 0, 0]),
    new Int32Array([6, 1080, 0, 0, 0]),
    new Int32Array([5, 1116, 0, 0, 0]),
    new Int32Array([5, 1116, 0, 0, 0]),
    new Int32Array([5, 1116, 0, 0, 0]),
    new Int32Array([5, 1016, 3600, 0, 0]),
    new Int32Array([0, 396, 32400, 0, 0]),
    new Int32Array([0, 396, 32400, 0, 0]),
    new Int32Array([0, 376, 33120, 0, 0]),
    new Int32Array([0, 335, 34596, 0, 0]),
    new Int32Array([0, 396, 32400, 0, 0]),
    new Int32Array([0, 376, 33120, 0, 0]),
    new Int32Array([0, 335, 34596, 0, 0]),
    new Int32Array([0, 335, 33596, 36000, 0]),
    new Int32Array([0, 335, 27296, 262800, 0]),
];

const ya4 = [
    new Int32Array([36, 0, 0, 0, 0]),
    new Int32Array([17, 684, 0, 0, 0]),
    new Int32Array([4, 999, 5508, 0, 0]),
    new Int32Array([4, 297, 30082, 25128, 0]),
    new Int32Array([0, 272, 24281, 450484, 90144]),
    new Int32Array([0, 120, 11765, 983521, 4213260]),
];

const ya5 = [
    new Int32Array([34, 72, 0, 0, 0]),
    new Int32Array([5, 1116, 0, 0, 0]),
    new Int32Array([4, 1148, 144, 0, 0]),
    new Int32Array([4, 1148, 144, 0, 0]),
    new Int32Array([4, 1080, 2592, 0, 0]),
    new Int32Array([4, 739, 14860, 288, 0]),
    new Int32Array([0, 396, 32400, 0, 0]),
    new Int32Array([0, 371, 33292, 288, 0]),
    new Int32Array([0, 298, 35716, 7632, 0]),
    new Int32Array([0, 272, 34033, 101900, 576]),
    new Int32Array([0, 388, 32680, 288, 0]),
    new Int32Array([0, 322, 34856, 7488, 0]),
    new Int32Array([0, 272, 34794, 74504, 576]),
    new Int32Array([0, 272, 27197, 346480, 55152]),
    new Int32Array([0, 256, 15488, 772640, 634752]),
];

const ya6 = [
    new Int32Array([25, 396, 0, 0, 0]),
    new Int32Array([5, 1112, 144, 0, 0]),
    new Int32Array([4, 1112, 1440, 0, 0]),
    new Int32Array([4, 631, 18756, 0, 0]),
    new Int32Array([4, 615, 19324, 288, 0]),
    new Int32Array([4, 523, 22528, 4176, 0]),
    new Int32Array([0, 333, 33656, 36432, 0]),
    new Int32Array([0, 322, 33854, 43560, 0]),
    new Int32Array([0, 297, 33393, 92540, 576]),
    new Int32Array([0, 272, 30181, 240284, 10944]),
    new Int32Array([0, 233, 17737, 739100, 576]),
    new Int32Array([0, 217, 18281, 739964, 10944]),
    new Int32Array([0, 192, 18895, 747036, 127008]),
    new Int32Array([0, 192, 17551, 782404, 595584]),
    new Int32Array([0, 184, 14192, 886751, 1565604]),
];

const ya7 = [
    new Int32Array([5, 1116, 0, 0, 0]),
    new Int32Array([4, 1148, 144, 0, 0]),
    new Int32Array([4, 1048, 3744, 0, 0]),
    new Int32Array([4, 999, 5508, 0, 0]),
    new Int32Array([0, 392, 32544, 0, 0]),
    new Int32Array([0, 375, 33156, 0, 0]),
    new Int32Array([0, 355, 33868, 288, 0]),
    new Int32Array([0, 335, 34588, 288, 0]),
    new Int32Array([0, 331, 34624, 4176, 0]),
    new Int32Array([0, 297, 35266, 25128, 0]),
    new Int32Array([0, 371, 33292, 288, 0]),
    new Int32Array([0, 331, 34732, 288, 0]),
    new Int32Array([0, 298, 35716, 7632, 0]),
    new Int32Array([0, 331, 33728, 36432, 0]),
    new Int32Array([0, 297, 34754, 43560, 0]),
    new Int32Array([0, 272, 34033, 101900, 576]),
    new Int32Array([0, 330, 27470, 263016, 0]),
    new Int32Array([0, 297, 28537, 267356, 576]),
    new Int32Array([0, 272, 28421, 303644, 10944]),
    new Int32Array([0, 272, 24281, 450484, 90144]),
];

const ya8 = [
    new Int32Array([34, 72, 0, 0, 0]),
    new Int32Array([11, 880, 720, 0, 0]),
    new Int32Array([3, 751, 15482, 9000, 0]),
    new Int32Array([3, 163, 30547, 225808, 104400]),
    new Int32Array([0, 195, 14249, 822591, 3288276]),
    new Int32Array([0, 57, 8951, 767859, 18563364]),
];

const ya9 = [
    new Int32Array([29, 252, 0, 0, 0]),
    new Int32Array([5, 1116, 0, 0, 0]),
    new Int32Array([3, 1115, 2628, 0, 0]),
    new Int32Array([3, 1146, 1512, 0, 0]),
    new Int32Array([3, 899, 10284, 4320, 0]),
    new Int32Array([3, 452, 25549, 34076, 576]),
    new Int32Array([0, 392, 32544, 0, 0]),
    new Int32Array([0, 333, 34408, 9360, 0]),
    new Int32Array([0, 236, 35179, 106580, 26496]),
    new Int32Array([0, 207, 27064, 426011, 397044]),
    new Int32Array([0, 357, 33552, 9072, 0]),
    new Int32Array([0, 249, 35142, 91080, 25920]),
    new Int32Array([0, 207, 28985, 359990, 284184]),
    new Int32Array([0, 207, 16674, 753203, 2083572]),
    new Int32Array([0, 165, 8770, 941530, 7506936]),
];

const ya10 = [
    new Int32Array([23, 468, 0, 0, 0]),
    new Int32Array([5, 1086, 1080, 0, 0]),
    new Int32Array([3, 1043, 5212, 288, 0]),
    new Int32Array([3, 659, 19036, 288, 0]),
    new Int32Array([3, 583, 21510, 9720, 0]),
    new Int32Array([3, 368, 27767, 62980, 4608]),
    new Int32Array([0, 325, 33734, 43992, 0]),
    new Int32Array([0, 289, 33359, 103644, 18144]),
    new Int32Array([0, 235, 30691, 266808, 121392]),
    new Int32Array([0, 207, 23831, 532351, 758772]),
    new Int32Array([0, 223, 18071, 739532, 18720]),
    new Int32Array([0, 175, 19349, 750336, 212976]),
    new Int32Array([0, 147, 18301, 802935, 983988]),
    new Int32Array([0, 147, 13709, 895395, 3606660]),
    new Int32Array([0, 129, 9184, 920983, 9389700]),
];

const ya11 = [
    new Int32Array([5, 1112, 144, 0, 0]),
    new Int32Array([3, 1144, 1584, 0, 0]),
    new Int32Array([3, 1055, 4788, 0, 0]),
    new Int32Array([3, 857, 11792, 4464, 0]),
    new Int32Array([0, 385, 32796, 0, 0]),
    new Int32Array([0, 371, 33292, 288, 0]),
    new Int32Array([0, 321, 34738, 13032, 0]),
    new Int32Array([0, 335, 34472, 4464, 0]),
    new Int32Array([0, 308, 34657, 32780, 576]),
    new Int32Array([0, 235, 34181, 143452, 39168]),
    new Int32Array([0, 345, 33984, 9072, 0]),
    new Int32Array([0, 309, 35268, 9504, 0]),
    new Int32Array([0, 236, 35555, 93060, 25920]),
    new Int32Array([0, 309, 34282, 45000, 0]),
    new Int32Array([0, 235, 34783, 122124, 26784]),
    new Int32Array([0, 207, 28547, 375536, 292176]),
    new Int32Array([0, 307, 28169, 267628, 1152]),
    new Int32Array([0, 235, 29373, 316128, 54000]),
    new Int32Array([0, 207, 25276, 488623, 460260]),
    new Int32Array([0, 207, 15791, 778381, 2321532]),
];

const ya12 = [
    new Int32Array([17, 680, 144, 0, 0]),
    new Int32Array([4, 983, 6076, 288, 0]),
    new Int32Array([3, 923, 9488, 1872, 0]),
    new Int32Array([3, 333, 29949, 29900, 576]),
    new Int32Array([3, 331, 29167, 60532, 4608]),
    new Int32Array([3, 283, 29081, 125244, 25920]),
    new Int32Array([0, 263, 24605, 449718, 117720]),
    new Int32Array([0, 245, 24912, 457129, 292860]),
    new Int32Array([0, 222, 23475, 526367, 735732]),
    new Int32Array([0, 207, 19394, 669443, 1573812]),
    new Int32Array([0, 120, 11720, 984849, 4223772]),
    new Int32Array([0, 108, 11969, 985331, 4443588]),
    new Int32Array([0, 93, 12122, 963477, 5731884]),
    new Int32Array([0, 93, 11334, 906514, 8803800]),
    new Int32Array([0, 93, 9540, 858470, 12858408]),
];

const ya13 = [
    new Int32Array([4, 1132, 720, 0, 0]),
    new Int32Array([3, 1091, 3484, 288, 0]),
    new Int32Array([3, 775, 14808, 2160, 0]),
    new Int32Array([3, 715, 16754, 9864, 0]),
    new Int32Array([0, 367, 33436, 288, 0]),
    new Int32Array([0, 296, 35680, 11504, 576]),
    new Int32Array([0, 284, 35649, 28172, 576]),
    new Int32Array([0, 268, 34079, 105284, 5760]),
    new Int32Array([0, 252, 33761, 136812, 29376]),
    new Int32Array([0, 222, 32167, 230992, 104400]),
    new Int32Array([0, 309, 35114, 15032, 576]),
    new Int32Array([0, 259, 35139, 78796, 5472]),
    new Int32Array([0, 223, 34893, 133328, 40752]),
    new Int32Array([0, 258, 27701, 345954, 74088]),
    new Int32Array([0, 222, 28523, 359568, 198288]),
    new Int32Array([0, 207, 25658, 472035, 562356]),
    new Int32Array([0, 246, 15840, 772067, 665748]),
    new Int32Array([0, 210, 17074, 766333, 952524]),
    new Int32Array([0, 195, 16968, 761467, 1964916]),
    new Int32Array([0, 195, 13487, 839379, 3671460]),
];

const ya14 = [
    new Int32Array([4, 1089, 2268, 0, 0]),
    new Int32Array([3, 647, 19404, 2592, 0]),
    new Int32Array([3, 559, 22396, 8928, 0]),
    new Int32Array([3, 527, 23025, 27740, 576]),
    new Int32Array([0, 313, 34013, 49484, 576]),
    new Int32Array([0, 293, 33443, 95796, 5184]),
    new Int32Array([0, 277, 32921, 134556, 32832]),
    new Int32Array([0, 267, 30329, 241000, 26640]),
    new Int32Array([0, 252, 30183, 263560, 103536]),
    new Int32Array([0, 222, 28408, 360893, 299628]),
    new Int32Array([0, 211, 18473, 740252, 31680]),
    new Int32Array([0, 186, 19069, 747694, 157752]),
    new Int32Array([0, 162, 19534, 758017, 303228]),
    new Int32Array([0, 185, 17752, 783317, 628812]),
    new Int32Array([0, 162, 18254, 788219, 874836]),
    new Int32Array([0, 147, 17470, 814155, 1657044]),
    new Int32Array([0, 180, 14314, 886931, 1587636]),
    new Int32Array([0, 155, 15088, 882887, 1896516]),
    new Int32Array([0, 141, 14977, 868919, 3196404]),
    new Int32Array([0, 141, 12630, 886913, 5590332]),
];

const ya15 = [
    new Int32Array([3, 1019, 6076, 288, 0]),
    new Int32Array([0, 355, 33824, 1872, 0]),
    new Int32Array([0, 331, 34492, 8928, 0]),
    new Int32Array([0, 297, 35133, 29900, 576]),
    new Int32Array([0, 284, 34771, 59668, 4608]),
    new Int32Array([0, 285, 35948, 16112, 576]),
    new Int32Array([0, 284, 35025, 50636, 576]),
    new Int32Array([0, 259, 34403, 105284, 5760]),
    new Int32Array([0, 222, 34305, 155740, 42624]),
    new Int32Array([0, 283, 28939, 270876, 6048]),
    new Int32Array([0, 258, 28885, 304624, 27504]),
    new Int32Array([0, 222, 29275, 334920, 111024]),
    new Int32Array([0, 258, 24785, 449718, 117720]),
    new Int32Array([0, 221, 25756, 457849, 292860]),
    new Int32Array([0, 207, 23447, 546031, 763956]),
];

const ya16 = [
    new Int32Array([31, 180, 0, 0, 0]),
    new Int32Array([6, 975, 3772, 288, 0]),
    new Int32Array([2, 466, 25089, 78660, 18144]),
    new Int32Array([2, 84, 23554, 584297, 1627164]),
    new Int32Array([0, 116, 6951, 880249, 14356620]),
    new Int32Array([0, 18, 6042, 425561, 36475740]),
];

const ya17 = [
    new Int32Array([23, 468, 0, 0, 0]),
    new Int32Array([4, 1148, 144, 0, 0]),
    new Int32Array([2, 995, 8200, 1584, 0]),
    new Int32Array([2, 1066, 5688, 0, 0]),
    new Int32Array([2, 603, 22062, 10568, 576]),
    new Int32Array([2, 205, 32081, 163840, 67248]),
    new Int32Array([0, 383, 32860, 288, 0]),
    new Int32Array([0, 254, 35419, 75284, 2304]),
    new Int32Array([0, 154, 29734, 402111, 269892]),
    new Int32Array([0, 140, 15913, 828583, 3482100]),
    new Int32Array([0, 296, 34104, 68256, 0]),
    new Int32Array([0, 164, 30562, 363296, 127584]),
    new Int32Array([0, 136, 17946, 801264, 2017440]),
    new Int32Array([0, 120, 7889, 1002899, 8538948]),
    new Int32Array([0, 70, 5652, 775017, 21974652]),
];

const ya18 = [
    new Int32Array([19, 608, 144, 0, 0]),
    new Int32Array([4, 1065, 3132, 0, 0]),
    new Int32Array([2, 884, 12012, 8208, 0]),
    new Int32Array([2, 655, 20336, 5328, 0]),
    new Int32Array([2, 444, 26523, 55852, 7200]),
    new Int32Array([2, 189, 30326, 243663, 214596]),
    new Int32Array([0, 304, 33253, 88380, 5184]),
    new Int32Array([0, 224, 30938, 271784, 135360]),
    new Int32Array([0, 153, 24544, 564925, 1181484]),
    new Int32Array([0, 140, 14007, 849405, 5202684]),
    new Int32Array([0, 193, 18775, 748820, 171648]),
    new Int32Array([0, 117, 18938, 811339, 1255572]),
    new Int32Array([0, 100, 13699, 913601, 5157036]),
    new Int32Array([0, 92, 7775, 917424, 13070160]),
    new Int32Array([0, 62, 5739, 706619, 24697476]),
];

const ya19 = [
    new Int32Array([4, 1130, 792, 0, 0]),
    new Int32Array([2, 1063, 5796, 0, 0]),
    new Int32Array([2, 991, 8364, 864, 0]),
    new Int32Array([2, 587, 22351, 20884, 1152]),
    new Int32Array([0, 371, 33292, 288, 0]),
    new Int32Array([0, 357, 33712, 3312, 0]),
    new Int32Array([0, 246, 35383, 86828, 6624]),
    new Int32Array([0, 327, 34262, 22392, 0]),
    new Int32Array([0, 237, 34453, 131064, 39312]),
    new Int32Array([0, 152, 28396, 445719, 527364]),
    new Int32Array([0, 288, 34388, 68400, 0]),
    new Int32Array([0, 260, 35352, 69984, 0]),
    new Int32Array([0, 158, 30668, 367220, 128880]),
    new Int32Array([0, 259, 34481, 102492, 5184]),
    new Int32Array([0, 157, 30147, 385270, 200952]),
    new Int32Array([0, 140, 17532, 803268, 2295216]),
    new Int32Array([0, 257, 28879, 305844, 38016]),
    new Int32Array([0, 155, 26546, 508717, 517068]),
    new Int32Array([0, 140, 16334, 823115, 3133332]),
    new Int32Array([0, 124, 7589, 978016, 9636912]),
];

const ya20 = [
    new Int32Array([14, 776, 576, 0, 0]),
    new Int32Array([4, 913, 8552, 1872, 0]),
    new Int32Array([2, 767, 15983, 16868, 576]),
    new Int32Array([2, 360, 29605, 53820, 5184]),
    new Int32Array([2, 300, 28857, 156860, 64512]),
    new Int32Array([2, 176, 27944, 340841, 409788]),
    new Int32Array([0, 243, 24528, 474225, 268380]),
    new Int32Array([0, 198, 22633, 576764, 1132416]),
    new Int32Array([0, 150, 18321, 737255, 3182580]),
    new Int32Array([0, 140, 12063, 859951, 7342452]),
    new Int32Array([0, 108, 11969, 977637, 4720572]),
    new Int32Array([0, 76, 12092, 946693, 7168140]),
    new Int32Array([0, 64, 10674, 863340, 12566448]),
    new Int32Array([0, 64, 7844, 761133, 19913580]),
    new Int32Array([0, 52, 6032, 616407, 28031940]),
];

const ya21 = [
    new Int32Array([4, 1099, 1908, 0, 0]),
    new Int32Array([2, 1019, 7348, 1152, 0]),
    new Int32Array([2, 751, 16778, 9000, 0]),
    new Int32Array([2, 520, 23769, 56524, 6336]),
    new Int32Array([0, 342, 34202, 5112, 0]),
    new Int32Array([0, 292, 35133, 36292, 3744]),
    new Int32Array([0, 225, 34874, 131282, 45720]),
    new Int32Array([0, 268, 32812, 150088, 34848]),
    new Int32Array([0, 220, 30222, 298601, 284508]),
    new Int32Array([0, 150, 25691, 530366, 1079064]),
    new Int32Array([0, 262, 35170, 73880, 2304]),
    new Int32Array([0, 222, 34976, 132004, 27504]),
    new Int32Array([0, 154, 30031, 392356, 236160]),
    new Int32Array([0, 220, 28078, 378260, 195408]),
    new Int32Array([0, 151, 25786, 529760, 931104]),
    new Int32Array([0, 140, 16413, 821065, 3104748]),
    new Int32Array([0, 210, 16875, 771659, 1018692]),
    new Int32Array([0, 140, 17488, 793184, 2715264]),
    new Int32Array([0, 132, 12957, 858233, 6618924]),
    new Int32Array([0, 128, 6962, 908191, 12776580]),
];

const ya22 = [
    new Int32Array([4, 1035, 4204, 288, 0]),
    new Int32Array([2, 642, 20738, 7704, 0]),
    new Int32Array([2, 555, 23523, 20180, 576]),
    new Int32Array([2, 410, 27049, 80676, 18144]),
    new Int32Array([0, 290, 33665, 91628, 7488]),
    new Int32Array([0, 275, 33057, 132372, 28512]),
    new Int32Array([0, 212, 30778, 291535, 191556]),
    new Int32Array([0, 253, 29938, 271332, 94608]),
    new Int32Array([0, 208, 27684, 401077, 444492]),
    new Int32Array([0, 151, 23054, 608233, 1646748]),
    new Int32Array([0, 184, 19038, 750756, 181008]),
    new Int32Array([0, 164, 19390, 761061, 286956]),
    new Int32Array([0, 113, 18750, 820147, 1368756]),
    new Int32Array([0, 164, 17961, 797571, 824580]),
    new Int32Array([0, 111, 17708, 838828, 2139984]),
    new Int32Array([0, 100, 13209, 915715, 5715972]),
    new Int32Array([0, 158, 14796, 886873, 1991484]),
    new Int32Array([0, 106, 15120, 886295, 4018500]),
    new Int32Array([0, 96, 12026, 896601, 8123868]),
    new Int32Array([0, 92, 7533, 877093, 14835708]),
];

const ya23 = [
    new Int32Array([2, 963, 9344, 1872, 0]),
    new Int32Array([0, 331, 34550, 6840, 0]),
    new Int32Array([0, 311, 34757, 25292, 576]),
    new Int32Array([0, 292, 34669, 52956, 5184]),
    new Int32Array([0, 225, 34049, 160400, 66672]),
    new Int32Array([0, 242, 35841, 75644, 2304]),
    new Int32Array([0, 242, 34959, 107252, 7488]),
    new Int32Array([0, 222, 34300, 156216, 31968]),
    new Int32Array([0, 153, 29610, 407273, 291420]),
    new Int32Array([0, 240, 29401, 308924, 43776]),
    new Int32Array([0, 220, 29234, 339556, 90576]),
    new Int32Array([0, 151, 26258, 521963, 600084]),
    new Int32Array([0, 220, 25312, 475809, 268380]),
    new Int32Array([0, 149, 23843, 596484, 1140480]),
    new Int32Array([0, 140, 15529, 836357, 3699900]),
];

const ya24 = [
    new Int32Array([10, 887, 1764, 0, 0]),
    new Int32Array([3, 719, 16407, 17156, 576]),
    new Int32Array([2, 641, 19951, 37220, 4032]),
    new Int32Array([2, 194, 30182, 243319, 180324]),
    new Int32Array([2, 185, 28264, 318235, 388980]),
    new Int32Array([2, 143, 26206, 434497, 830268]),
    new Int32Array([0, 183, 14564, 820763, 3505716]),
    new Int32Array([0, 160, 14565, 819849, 4610412]),
    new Int32Array([0, 136, 13405, 831119, 6827796]),
    new Int32Array([0, 132, 10367, 861740, 9849312]),
    new Int32Array([0, 55, 8811, 772043, 18687492]),
    new Int32Array([0, 47, 8633, 762062, 19650744]),
    new Int32Array([0, 40, 8204, 717461, 22138956]),
    new Int32Array([0, 40, 7232, 643295, 26068644]),
    new Int32Array([0, 36, 6082, 562587, 30651156]),
];

const ya25 = [
    new Int32Array([3, 1079, 3916, 288, 0]),
    new Int32Array([2, 887, 11834, 10728, 0]),
    new Int32Array([2, 476, 25507, 51044, 4032]),
    new Int32Array([2, 402, 27073, 90180, 18144]),
    new Int32Array([0, 318, 34810, 14312, 576]),
    new Int32Array([0, 232, 34908, 121056, 43200]),
    new Int32Array([0, 200, 34336, 181552, 99648]),
    new Int32Array([0, 200, 26978, 434919, 514404]),
    new Int32Array([0, 176, 26107, 485813, 930780]),
    new Int32Array([0, 147, 23378, 600873, 1678428]),
    new Int32Array([0, 221, 35079, 128568, 64368]),
    new Int32Array([0, 182, 29423, 372592, 429264]),
    new Int32Array([0, 148, 27194, 487861, 754668]),
    new Int32Array([0, 176, 17571, 762085, 2047644]),
    new Int32Array([0, 139, 17798, 786039, 2617380]),
    new Int32Array([0, 132, 14067, 884661, 4228956]),
    new Int32Array([0, 152, 9103, 939942, 7739064]),
    new Int32Array([0, 113, 10135, 926300, 8712288]),
    new Int32Array([0, 100, 9481, 906351, 10884564]),
    new Int32Array([0, 100, 6941, 887101, 14869404]),
];

const ya26 = [
    new Int32Array([3, 985, 7264, 1584, 0]),
    new Int32Array([2, 595, 21997, 23276, 576]),
    new Int32Array([2, 395, 27547, 82204, 17568]),
    new Int32Array([2, 340, 27770, 144132, 65232]),
    new Int32Array([0, 269, 33277, 131568, 52272]),
    new Int32Array([0, 226, 30426, 285363, 216756]),
    new Int32Array([0, 195, 28399, 389959, 524628]),
    new Int32Array([0, 196, 23900, 538799, 950436]),
    new Int32Array([0, 173, 22617, 594924, 1665792]),
    new Int32Array([0, 146, 19382, 710497, 2957436]),
    new Int32Array([0, 159, 19533, 759847, 378612]),
    new Int32Array([0, 133, 18457, 807913, 1255788]),
    new Int32Array([0, 107, 17761, 834132, 2426976]),
    new Int32Array([0, 133, 14018, 894693, 3884652]),
    new Int32Array([0, 105, 14160, 885933, 5322348]),
    new Int32Array([0, 100, 11603, 903632, 8232336]),
    new Int32Array([0, 120, 9386, 919460, 9602640]),
    new Int32Array([0, 92, 9959, 897073, 10972332]),
    new Int32Array([0, 88, 9081, 845101, 14167836]),
    new Int32Array([0, 88, 6944, 797786, 18640728]),
];

const ya27 = [
    new Int32Array([2, 850, 13146, 11448, 0]),
    new Int32Array([0, 310, 34855, 23044, 1152]),
    new Int32Array([0, 296, 34455, 55420, 7200]),
    new Int32Array([0, 232, 33661, 164996, 77472]),
    new Int32Array([0, 200, 32377, 248703, 221076]),
    new Int32Array([0, 209, 35429, 131512, 64656]),
    new Int32Array([0, 208, 34703, 158780, 70560]),
    new Int32Array([0, 182, 29012, 387017, 442620]),
    new Int32Array([0, 147, 26918, 497879, 798372]),
    new Int32Array([0, 207, 29618, 341130, 142776]),
    new Int32Array([0, 181, 25868, 495979, 641268]),
    new Int32Array([0, 146, 24254, 583029, 1232172]),
    new Int32Array([0, 180, 16617, 776622, 2574072]),
    new Int32Array([0, 142, 16946, 792561, 3346812]),
    new Int32Array([0, 136, 13415, 872781, 5315004]),
];

const ya28 = [
    new Int32Array([3, 876, 11070, 5832, 0]),
    new Int32Array([2, 355, 29081, 78820, 17568]),
    new Int32Array([2, 312, 28766, 144712, 59904]),
    new Int32Array([2, 268, 28254, 217343, 161604]),
    new Int32Array([0, 227, 24896, 477159, 432324]),
    new Int32Array([0, 209, 23554, 535275, 919188]),
    new Int32Array([0, 185, 22006, 601857, 1648188]),
    new Int32Array([0, 194, 19630, 671532, 1799280]),
    new Int32Array([0, 172, 18904, 699721, 2751804]),
    new Int32Array([0, 145, 16482, 774441, 4460508]),
    new Int32Array([0, 100, 12078, 980097, 4863996]),
    new Int32Array([0, 87, 12104, 965251, 5971284]),
    new Int32Array([0, 71, 11891, 942537, 7811532]),
    new Int32Array([0, 87, 11301, 910749, 8974044]),
    new Int32Array([0, 70, 11128, 900933, 10344780]),
    new Int32Array([0, 64, 10008, 845763, 14062356]),
    new Int32Array([0, 87, 9602, 858987, 13039380]),
    new Int32Array([0, 70, 9669, 843115, 14317092]),
    new Int32Array([0, 64, 8948, 788345, 17503164]),
    new Int32Array([0, 64, 7347, 721049, 22000716]),
];

const ya29 = [
    new Int32Array([2, 711, 17893, 20684, 576]),
    new Int32Array([0, 277, 35301, 49644, 5184]),
    new Int32Array([0, 250, 32889, 169600, 72432]),
    new Int32Array([0, 216, 31766, 251079, 180900]),
    new Int32Array([0, 191, 29823, 346777, 420300]),
    new Int32Array([0, 196, 34817, 169610, 92808]),
    new Int32Array([0, 195, 28619, 387703, 320724]),
    new Int32Array([0, 180, 26178, 483327, 741636]),
    new Int32Array([0, 147, 24325, 575456, 1366128]),
    new Int32Array([0, 185, 17665, 769685, 1232316]),
    new Int32Array([0, 172, 17499, 767034, 2149416]),
    new Int32Array([0, 137, 17091, 792659, 3388644]),
    new Int32Array([0, 172, 14184, 836845, 3932460]),
    new Int32Array([0, 137, 14526, 834307, 5213556]),
    new Int32Array([0, 132, 11813, 863857, 7899084]),
];

const ya30 = [
    new Int32Array([2, 537, 23595, 40820, 4032]),
    new Int32Array([0, 260, 32786, 160172, 78768]),
    new Int32Array([0, 239, 29984, 285233, 187740]),
    new Int32Array([0, 215, 28156, 375495, 427140]),
    new Int32Array([0, 191, 26442, 456345, 857628]),
    new Int32Array([0, 147, 19675, 767435, 481284]),
    new Int32Array([0, 147, 18377, 798257, 1053900]),
    new Int32Array([0, 133, 17615, 821824, 1846224]),
    new Int32Array([0, 106, 17096, 842747, 3025332]),
    new Int32Array([0, 141, 15264, 885864, 2214432]),
    new Int32Array([0, 128, 15090, 876847, 3371076]),
    new Int32Array([0, 101, 14852, 877549, 4913964]),
    new Int32Array([0, 128, 12865, 889903, 5784660]),
    new Int32Array([0, 100, 13053, 881311, 7156692]),
    new Int32Array([0, 96, 11075, 873594, 10184616]),
];

const ya31 = [
    new Int32Array([0, 278, 34449, 78676, 17568]),
    new Int32Array([0, 196, 34220, 190904, 99936]),
    new Int32Array([0, 195, 29493, 359469, 204444]),
    new Int32Array([0, 195, 25955, 480507, 432324]),
    new Int32Array([0, 180, 24042, 554123, 961236]),
    new Int32Array([0, 146, 22638, 628265, 1698012]),
];

const y = [ya1, ya2, ya3, ya4, ya5, ya6, ya7, ya8, ya9, ya10, ya11, ya12, ya13, ya14, ya15, ya16,
    ya17, ya18, ya19, ya20, ya21, ya22, ya23, ya24, ya25, ya26, ya27, ya28, ya29, ya30, ya31];

function getRaceBGprobs(board) {
    let tot = 0, i, group = 0;
    // g_assert(board[5] == 0);

    for (i = 4; i >= 0; --i) {
        if (board[i])
            group += (0x1 << i);
        tot += board[i];
    }

    // g_assert(group < 32);

    if (tot > 6)
        return 0;

    {
        let grpSize = 0
			, b1 = new Uint32Array(6).fill(0)
			, k;

        for (k = 0; k < 5; ++k) {
            if ((group & (0x1 << k))) {
                //g_assert(board[k] > 0);
                b1[grpSize] = board[k] - 1;
                ++grpSize;
            }
        }

        return y[group - 1][PositionIndex(grpSize, b1)];
    }
}

const CACHEHIT = 0xffffffff;

/* MurmurHash3  https://code.google.com/p/smhasher/wiki/MurmurHash */
function GetHashKey(hashMask, e) {
    let hash = e.nEvalContext;

    hash *= 0xcc9e2d51;
    hash = (hash << 15) | (hash >> (32 - 15));
    hash *= 0x1b873593;

    hash = (hash << 13) | (hash >> (32 - 13));
    hash = hash * 5 + 0xe6546b64;

    for (let i = 0; i < 7; i++) {
        let k = e.key[i];

        k *= 0xcc9e2d51;
        k = (k << 15) | (k >> (32 - 15));
        k *= 0x1b873593;

        hash ^= k;
        hash = (hash << 13) | (hash >> (32 - 13));
        hash = hash * 5 + 0xe6546b64;
    }

    /* Real MurmurHash3 has a "hash ^= len" here,
     * but for us len is constant. Skip it */

    hash ^= hash >> 16;
    hash *= 0x85ebca6b;
    hash ^= hash >> 13;
    hash *= 0xc2b2ae35;
    hash ^= hash >> 16;

    return (hash & hashMask);
}

function CacheCreate(c, s) {
	// if (s > 1 << 31)
    //     return -1;

    c.size = s;
    /* adjust size to smallest power of 2 GE to s */
    while ((s & (s - 1)) != 0)
        s &= (s - 1);

    c.size = (s < c.size) ? 2 * s : s;
    c.hashMask = (c.size >> 1) - 1;

	// c.entries = new Array(c.size / 2);
	c.entries = []
}

function CacheLookup(pc, e, arOut, arCubeful) {
    const l = GetHashKey(pc.hashMask, e);

	let i = pc.entries[l];

	if (!i) {
		i = initCacheNode();
		pc.entries[l] = i;
	}

    if (!EqualKeys(i.nd_primary.key, e.key) || i.nd_primary.nEvalContext != e.nEvalContext) {       /* Not in primary slot */
        if (!EqualKeys(i.nd_secondary.key, e.key) || i.nd_secondary.nEvalContext != e.nEvalContext) {       /* Cache miss */
            return l;
        } else {                /* Found in second slot, promote "hot" entry */
            let tmp = i.nd_primary;

            i.nd_primary = i.nd_secondary;
            i.nd_secondary = tmp;
        }
    }

    /* Cache hit */
	arOut.set(i.nd_primary.ar.subarray(0, arOut.length));
	//arOut.splice(0, arOut.length, ...e.nd_primary.ar);

    // memcpy(arOut, pc.entries[l].nd_primary.ar, sizeof(float) * 5 /*NUM_OUTPUTS */ );
    //if (arCubeful)
     //   arCubeful = pc.entries[l].nd_primary.ar[5];   /* Cubeful equity stored in slot 5 */



    return CACHEHIT;
}

function CacheAdd(pc, e, l) {

	let i = pc.entries[l];

	if (!i) {
		i = initCacheNode();
		pc.entries[l] = i;
	}

    i.nd_secondary = i.nd_primary;
    i.nd_primary = e;

}

function initCacheNode() {
	return {
		nd_primary: newCacheNode(),
		nd_secondary: newCacheNode()
	}
}

function newCacheNode() {
	return {
		key: initKey(),
		nEvalContext: 0,
		ar: new Float32Array(6)
	};
}

function initBoard(init=true) {

	const b = new Uint32Array(25).fill(0);

	if (init) {
		b[5] = 5;
		b[7] = 3;
		b[12] = 5;
		b[23] = 2;
	}

	// b[24] = 3;

	return [ b, new Uint32Array(b) ];
}

function initCubeInfo() {
	return {
		nCube: 0,
		fCubeOwner: 0,
		fMove: 0,
		nMatchTo: 0,
		anScore: [0, 0],
		fCrawford: 0,
		fJacoby: 0,
		fBeavers: 0,
		arGammonPrice: new Float32Array(4),
		bgv: VARIATION_STANDARD
	};
}

function initMatchState() {
	return {
		anBoard:  initBoard(true),
		anDice: [0, 0],
		fTurn: 0,
		fResigned: 0,
		fResignationDeclined: 0,
		fDoubled: false,
		cGames: 0,
		fMove: 0,
		fCubeOwner: -1,
    	fCrawford: false,
		fPostCrawford: false,
    	nMatchTo: 0,
		anScore: [0, 0],
		nCube: 1,
		cBeavers: 0,
		bgv: VARIATION_STANDARD,
		fCubeUse: true,
		fJacoby: true,
		gs: GameState.GAME_NONE
	};
}

function initKey() {
	return new Uint32Array(7).fill(0);
}

function initEvalContext(fCubeful=true, nPlies=1, fUsePrune=false) {
	return {
		fCubeful /* cubeful evaluation */
		, nPlies
		, fUsePrune 
		, fDeterministic: true 
		, rNoise: 0.0               /* standard deviation */
	};
}

function initEvalSetup() {
	return {
		et: 0,
		ec: initEvalContext(),
		rc: {
			aecCube: [initEvalContext(false, 2), initEvalContext(false, 2)], 
			aecChequer: [initEvalContext(false, 0), initEvalContext(false, 0)],
			aecCubeLate: [initEvalContext(false, 2), initEvalContext(false, 2)],
			aecChequerLate: [initEvalContext(false, 0), initEvalContext(false, 0)],
			aecCubeTrunc: initEvalContext(false, 2),
			aecChequerTrunc: initEvalContext(false, 2),

			aaamfChequer: [ initMoveFilter(MAX_FILTER_PLIES), initMoveFilter(MAX_FILTER_PLIES) ],
			aaamfLate: [ initMoveFilter(MAX_FILTER_PLIES), initMoveFilter(MAX_FILTER_PLIES) ],
 
			fCubeful: false,    /* Cubeful rollout */
			fVarRedn: true,    /* variance reduction */
			fInitial: false,    /* roll out as opening position */
			fRotate: true,     /* quasi-random dice */
			fTruncBearoff2: true,      /* cubeless rollout: trunc at BEAROFF2 */
			fTruncBearoffOS: true,     /* cubeless rollout: trunc at BEAROFF_OS */
			fLateEvals: false,  /* enable different evals for later moves */
			fDoTruncate: true, /* enable truncated rollouts */
			fStopOnSTD: false,  /* stop when std's are small enough */
			fStopOnJsd: false,
			fStopMoveOnJsd: false,      /* stop multi-line rollout when jsd
												* is small enough */
			nTruncate: 10,   /* truncation */
			nTrials: 1296,       /* number of rollouts */
			nLate: 5,       /* switch evaluations on move nLate of game */
			// rng rngRollout;
			nSeed: 0,
			nMinimumGames: 324, /* always do at least this many */
			rStdLimit: 0.01,            /* stop when std < this */
			nMinimumJsdGames: 324,
			rJsdLimit: 2.33,
			nGamesDone: 0,
			rStoppedOnJSD: 0.0,
			nSkip: 0
		}
	}
}

function toFilter(Accept=0, Extra=0, Threshold=0.0) {
	return { Accept, Extra, Threshold };
}

function initMoveFilter(type='normal') {

	const filters = {

		tiny: [ 
			[ toFilter(0,  5, .08), toFilter(), toFilter(), toFilter() ],
			[ toFilter(0,  5, .08), toFilter(-1), toFilter(), toFilter() ],
			[ toFilter(0,  5, .08), toFilter(-1), toFilter(0, 2, .02), toFilter() ],
			[ toFilter(0,  5, .08), toFilter(-1), toFilter(0, 2, .02), toFilter(-1) ]
		],

		narrow: [
			[ toFilter(0,  8, .12), toFilter(), toFilter(), toFilter() ],
			[ toFilter(0,  8, .12), toFilter(-1), toFilter(), toFilter() ],
			[ toFilter(0,  8, .12), toFilter(-1), toFilter(0, 2, .03), toFilter() ],
			[ toFilter(0,  8, .12), toFilter(-1), toFilter(0, 2, .03), toFilter(-1) ]
		],

		normal: [
			[ toFilter(0,  8, .16), toFilter(), toFilter(), toFilter() ],
			[ toFilter(0,  8, .16), toFilter(-1), toFilter(), toFilter() ],
			[ toFilter(0,  8, .16), toFilter(-1), toFilter(0, 2, .04), toFilter() ],
			[ toFilter(0,  8, .16), toFilter(-1), toFilter(0, 2, .04), toFilter(-1) ]
		],

		large: [
			[ toFilter(0,  16, .32), toFilter(), toFilter(), toFilter() ],
			[ toFilter(0,  16, .32), toFilter(-1), toFilter(), toFilter() ],
			[ toFilter(0,  16, .32), toFilter(-1), toFilter(0, 4, .08), toFilter() ],
			[ toFilter(0,  16, .32), toFilter(-1), toFilter(0, 4, .08), toFilter(-1) ]
		],

		huge: [
			[ toFilter(0,  20, .44), toFilter(), toFilter(), toFilter() ],
			[ toFilter(0,  20, .44), toFilter(-1), toFilter(), toFilter() ],
			[ toFilter(0,  20, .44), toFilter(-1), toFilter(0, 6, .11), toFilter() ],
			[ toFilter(0,  20, .44), toFilter(-1), toFilter(0, 6, .11), toFilter(-1) ]
		]

	};

	return filters[type];
}

function initMoveList() {
	return { 
		cMoves: 0,
		cMaxMoves: 0,
		cMaxPips: 0,
		iMoveBest: 0,
		rBestScore: 0.0,
		amMoves: null
	};
}


const NNEVAL_NONE = 0
    , NNEVAL_SAVE = 1
    , NNEVAL_FROMBASE = 2

    , NNSTATE_NONE = -1
    , NNSTATE_INCREMENTAL = 0
    , NNSTATE_DONE = 1
	;


function NNevalAction(nState) {
    if (!nState)
        return NNEVAL_NONE;

    switch (nState.state) {
    case NNSTATE_NONE:
        {
            /* incremental evaluation not useful */
            return NNEVAL_NONE;
        }
    case NNSTATE_INCREMENTAL:
        {
            /* next call should return FROMBASE */
            nState.state = NNSTATE_DONE;

            /* starting a new context; save base in the hope it will be useful */
            return NNEVAL_SAVE;
        }
    case NNSTATE_DONE:
        {
            /* context hit!  use the previously computed base */
            return NNEVAL_FROMBASE;
        }
    }
    /* never reached */
    return NNEVAL_NONE;         /* for the picky compiler */
}

function Evaluate(nn, arInput, ar, arOutput, saveAr)
{
    const cHidden = nn.cHidden;
    let i, j, k, n;
    let prWeight;

    /* Calculate activity at hidden nodes */
    for (i = 0; i < cHidden; i++)
        ar[i] = nn.arHiddenThreshold[i];

    prWeight = nn.arHiddenWeight;

    for (i = 0; i < nn.cInput; i++) {
        const ari = arInput[i];

        if (ari == 0.0) {
			prWeight = prWeight.subarray(cHidden);
		}
        else {

			n = 0;
			k = 0;

            if (ari == 1.0)
                for (j = cHidden; j; j--)
                    ar[n++] += prWeight[k++];
            else
                for (j = cHidden; j; j--)
                    ar[n++] += prWeight[k++] * ari;

			prWeight = prWeight.subarray(k);
        }
    }

    if (saveAr)
        //memcpy(saveAr, ar, cHidden * sizeof(*saveAr));
		saveAr.set(ar.subarray(0, cHidden));

    for (i = 0; i < cHidden; i++)
        ar[i] = sigmoid(-nn.rBetaHidden * ar[i]);

    /* Calculate activity at output nodes */
    prWeight = nn.arOutputWeight;

    for (i = 0, k = 0; i < nn.cOutput; i++) {
        let r = nn.arOutputThreshold[i];

        for (j = 0; j < cHidden; j++)
            r += ar[j] * prWeight[k++];

        arOutput[i] = sigmoid(-nn.rBetaOutput * r);
    }
}

function EvaluateFromBase(nn, arInputDif, ar, arOutput) {
    let i, j, k, n;
    let prWeight;

    /* Calculate activity at hidden nodes */
    /*    for( i = 0; i < nn.cHidden; i++ )
     * ar[ i ] = nn.arHiddenThreshold[ i ]; */

    prWeight = nn.arHiddenWeight;

    for (i = 0; i < nn.cInput; ++i) {
        const ari = arInputDif[i];

        if (ari == 0.0) {
			prWeight = prWeight.subarray(nn.cHidden);
		}
        else {

			n = 0;
			k = 0;

            if (ari == 1.0)
                for (j = nn.cHidden; j; j--)
                    ar[n++] += prWeight[k++];
            else if (ari == -1.0)
                for (j = nn.cHidden; j; j--)
					ar[n++] -= prWeight[k++];
            else
                for (j = nn.cHidden; j; j--)
					ar[n++] += prWeight[k++] * ari;

			prWeight = prWeight.subarray(k);
        }
    }

    for (i = 0; i < nn.cHidden; i++)
        ar[i] = sigmoid(-nn.rBetaHidden * ar[i]);

    /* Calculate activity at output nodes */
    prWeight = nn.arOutputWeight;

    for (i = 0, k = 0; i < nn.cOutput; i++) {
        let r = nn.arOutputThreshold[i];

        for (j = 0; j < nn.cHidden; j++)
            r += ar[j] * prWeight[k++];

        arOutput[i] = sigmoid(-nn.rBetaOutput * r);
    }
}


function NeuralNetEvaluate(nn, arInput, arOutput, nState) {
	const ar = new Float32Array(nn.cHidden);
   
    switch (NNevalAction(nState)) {
    case NNEVAL_NONE:
        {
            Evaluate(nn, arInput, ar, arOutput, 0);
            break;
        }
    case NNEVAL_SAVE:
        {
            nState.cSavedIBase = nn.cInput;
            // memcpy(nState.savedIBase, arInput, nn.cInput * sizeof(*ar));
			nState.savedIBase = new Float32Array(arInput);

			if (!nState.savedBase)
				nState.savedBase = new Float32Array(nn.cHidden);

            Evaluate(nn, arInput, ar, arOutput, nState.savedBase);
            break;
        }
    case NNEVAL_FROMBASE:
        {
            if (nState.cSavedIBase != nn.cInput) {
                Evaluate(pnn, arInput, ar, arOutput, 0);
                break;
            }
            // memcpy(ar, nState.savedBase, nn.cHidden * sizeof(*ar));
			ar.set(nState.savedBase.subarray(0, nn.cHidden));

            {

                for (let i = 0; i < nn.cInput; ++i) {
                    if (arInput[i] != nState.savedIBase[i] /*lint --e(777) */ ) {
                        arInput[i] -= nState.savedIBase[i];
                    } else {
                        arInput[i] = 0.0;
                    }
                }
            }
            EvaluateFromBase(nn, arInput, ar, arOutput);
            break;
        }
    }
    return 0;
}

function NeuralNetLoadBinary(nn, r) {

	// r.skip(8); // ????

	nn.cInput = r.readUint32();
	nn.cHidden = r.readUint32();
	nn.cOutput = r.readUint32();

	r.readInt32(); // dummy

	nn.rBetaHidden = r.readFloat32();
	nn.rBetaOutput = r.readFloat32();

    if (nn.cInput < 1 || nn.cHidden < 1 || nn.cOutput < 1 || nn.rBetaHidden <= 0.0 || nn.rBetaOutput <= 0.0) {
        console.error('Failed to load Neaural net from binary');
        return -1;
    }

    nn.nTrained = 1;

	// console.debug(nn);

	// r.skip(8); // ????

	nn.arHiddenWeight = r.readFloat32Array(nn.cInput * nn.cHidden);
	nn.arOutputWeight = r.readFloat32Array(nn.cHidden * nn.cOutput);
	nn.arHiddenThreshold = r.readFloat32Array(nn.cHidden);
	nn.arOutputThreshold = r.readFloat32Array(nn.cOutput);

	// dump(nn.arHiddenWeight);
	// dump(nn.arOutputWeight);
	// dump(nn.arHiddenThreshold);
	// dump(nn.arOutputThreshold);

    return 0;
}



/* Calculate an approximation to the sigmoid function 1 / ( 1 + e^x ).
 * This is executed very frequently during neural net evaluation, so
 * careful optimisation here pays off.
 * 
 * Statistics on sigmoid(x) calls:
 * * >99% of the time, x is positive.
 * *  82% of the time, 3 < abs(x) < 8.
 * 
 * 02/2017: The numbers above are 10+ years old
 * (old neural nets, possibly pruning nets not yet in use).
 * Current stats :
 * * 85% of the time, x is positive, comprising 80% < 10 and 20% > 10
 * * 15% of the time, x is negative with 99%+ > -10
 */

function sigmoid(xin) {
	const e = new Float32Array([
		0.10000000000000001,
		0.11051709180756478,
		0.12214027581601698,
		0.13498588075760032,
		0.14918246976412702,
		0.16487212707001281,
		0.18221188003905089,
		0.20137527074704767,
		0.22255409284924679,
		0.245960311115695,
		0.27182818284590454,
		0.30041660239464335,
		0.33201169227365473,
		0.36692966676192446,
		0.40551999668446748,
		0.44816890703380646,
		0.49530324243951152,
		0.54739473917271997,
		0.60496474644129461,
		0.66858944422792688,
		0.73890560989306509,
		0.81661699125676512,
		0.90250134994341225,
		0.99741824548147184,
		1.1023176380641602,
		1.2182493960703473,
		1.3463738035001691,
		1.4879731724872838,
		1.6444646771097049,
		1.817414536944306,
		2.0085536923187668,
		2.2197951281441637,
		2.4532530197109352,
		2.7112638920657881,
		2.9964100047397011,
		3.3115451958692312,
		3.6598234443677988,
		4.0447304360067395,
		4.4701184493300818,
		4.9402449105530168,
		5.4598150033144233,
		6.034028759736195,
		6.6686331040925158,
		7.3699793699595784,
		8.1450868664968148,
		9.0017131300521811,
		9.9484315641933776,
		10.994717245212353,
		12.151041751873485,
		13.428977968493552,
		14.841315910257659,
		16.402190729990171,
		18.127224187515122,
		20.033680997479166,
		22.140641620418716,
		24.469193226422039,
		27.042640742615255,
		29.886740096706028,
		33.029955990964865,
		36.503746786532886,
		40.34287934927351,
		44.585777008251675,
		49.274904109325632,
		54.457191012592901,
		60.184503787208222,
		66.514163304436181,
		73.509518924197266,
		81.24058251675433,
		89.784729165041753,
		99.227471560502622,
		109.66331584284585,
		121.19670744925763,
		133.9430764394418,
		148.02999275845451,
		163.59844299959269,
		180.80424144560632,
		199.81958951041173,
		220.83479918872089,
		244.06019776244983,
		269.72823282685101,
		298.09579870417281,
		329.44680752838406,
		364.09503073323521,
		402.38723938223131,
		444.7066747699858,
		491.47688402991344,
		543.16595913629783,
		600.29122172610175,
		663.42440062778894,
		733.19735391559948,
		810.3083927575384,
		895.52927034825075,
		989.71290587439091,
		1093.8019208165192,
		1208.8380730216988,
		1335.9726829661872,
		1476.4781565577266,
		1631.7607198015421,
		1803.3744927828525,
		1993.0370438230298,
		1993.0370438230298         /* one extra :-) */
	]);


    if (xin >= 0.0) { 
        /* xin is almost always positive; we place this branch of the `if'
         * first, in the hope that the compiler/processor will predict the
         * conditional branch will not be taken. */
        if (xin < 10.0) {
            /* again, predict the branch not to be taken */
            const x1 = 10.0 * xin;
            const i = parseInt(x1);

            return 1.0 / (1.0 + e[i] * (10 - i + x1));
        } else
            return 1.0 / 19931.370438230298;
    } else {
        if (xin > -10.0) {
            const x1 = -10.0 * xin;
            const i = parseInt(x1);

            return 1.0 - 1.0 / (1 + e[i] * (10 - i + x1));
        } else
            return 19930.370438230298 / 19931.370438230298;
    }
}




const nBeavers = 3;
const fComputerDecision = false;
const cCache = 1 << CACHE_SIZE_DEFAULT;

const rTSCubeX = 0.6   /* for match play only */
	, rOSCubeX = 0.6
	, rRaceFactorX = 0.00125
	, rRaceCoefficientX = 0.55
	, rRaceMax = 0.7
	, rRaceMin = 0.6
	, rCrashedX = 0.68
	, rContactX = 0.68
	;

const cEval = { entries: [], hashMask: 0, size: 0 },
	cpEval = { entries: [], hashMask: 0, size: 0 }
	;

const gMoves = new Array(MAX_INCOMPLETE_MOVES);
const gNNState = new Array(3);

for (let i = 0; i < gMoves.length; ++i)
	gMoves[i] = initMove();

for (let i = 0; i < gNNState.length; ++i)
	gNNState[i] = { state: NNStateType.NNSTATE_NONE, savedBase: null, saveIBase: null };

const ecBasic = initEvalContext(false, 0, false, true, 0.0);
const defaultFilters = initMoveFilter('normal');
// const defaultFilters = initMoveFilter('tiny');

const acef = [
    EvalOver,
    /*EvalHypergammon1*/,
    /*EvalHypergammon2*/,
    /*EvalHypergammon3*/,
    /*EvalBearoff2*/, /*EvalBearoffTS*/,
    /*EvalBearoff1*/, /*EvalBearoffOS*/,
    EvalRace, EvalCrashed, EvalContact
];

const bc1 = null, bc2 = null;
const anChequers = new Int32Array([ 15, 15, 1, 2, 3 ]);

function cloneBoard(anBoard) {
	const [ b, w ] = anBoard;
	return [ new Uint32Array(b), new Uint32Array(w)];
}

function initMove() {
	return {
		anMove: new Int8Array(8).fill(0),
    	key: initKey(),
		cMoves: 0, cPips: 0,
		rScore: .0, rScore2: .0,
		arEvalMove: new Float32Array(NUM_ROLLOUT_OUTPUTS),
		arEvalStdDev: new Float32Array(NUM_ROLLOUT_OUTPUTS),

		esMove: initEvalSetup(),
		cmark: CMark.CMARK_NONE
	}
}

function initMoveInfo() {
	return {

		/* ordinal number of the game within a match */
		i: 0,
		/* match length */
		nMatch: 1,
		/* match score BEFORE the game */
		anScore: [0, 0],
		/* the Crawford rule applies during this match */
		fCrawford: 0,
		/* this is the Crawford game */
		fCrawfordGame: 0,
		fJacoby: 0,
		/* who won (-1 = unfinished) */
		fWinner: -1,
		/* how many points were scored by the winner */
		nPoints: 0,
		/* the game was ended by resignation */
		fResigned: 0,
		/* how many automatic doubles were rolled */
		nAutoDoubles: 0,
		/* Type of game */
		//bgvariation bgv; STANDARD
		/* Cube used in game */
		fCubeUse: 0
	};
}

function initNeuralNet() {
	return { 
		cInput: 0,
		cHidden: 0,
		cOutput: 0,
		nTrained: 0,
		rBetaHidden: 0.0,
		rBetaOutput: 0.0,
		arHiddenWeight: null,
		arOutputWeight: null,
		arHiddenThreshold: null,
		arOutputThreshold: null
	};
}

const nnContact = initNeuralNet()
	, nnRace = initNeuralNet()
	, nnCrashed = initNeuralNet()
	, nnpContact = initNeuralNet()
	, nnpRace = initNeuralNet()
	, nnpCrashed = initNeuralNet()
	;

const anEscapes = new Int32Array(0x1000)
	, anEscapes1 = new Int32Array(0x1000)
	, anPoint = new Int32Array([0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1 ])
	;

function EvalInitialise(reader, fNoBearoff=true) {

	CacheCreate(cEval, cCache);
	CacheCreate(cpEval, 1 << 16);

	ComputeTable();

	reader.skip(8); // ????

	NeuralNetLoadBinary(nnContact, reader);
	NeuralNetLoadBinary(nnRace, reader);
	NeuralNetLoadBinary(nnCrashed, reader);
	NeuralNetLoadBinary(nnpContact, reader);
	NeuralNetLoadBinary(nnpRace, reader);
	NeuralNetLoadBinary(nnpCrashed, reader);

}


function GetMatchStateCubeInfo(ci, ms) {

	SetCubeInfo(ci, ms.nCube, ms.fCubeOwner, ms.fMove,
		ms.nMatchTo, ms.anScore, ms.fCrawford, ms.fJacoby, nBeavers, ms.bgv);
}

function SetCubeInfo(ci, nCube, fCubeOwner, fMove, nMatchTo, anScore, fCrawford, fJacoby, fBeavers, bgv) {
	return nMatchTo 
		? SetCubeInfoMatch(ci, nCube, fCubeOwner, fMove, nMatchTo, anScore, fCrawford, bgv)
		: SetCubeInfoMoney(ci, nCube, fCubeOwner, fMove, fJacoby, fBeavers, bgv);
}

function SetCubeInfoMoney(ci, nCube, fCubeOwner, fMove, fJacoby, fBeavers, bgv) {

	ci.nCube = nCube;
	ci.fCubeOwner = fCubeOwner;
	ci.fMove = fMove;
	ci.fJacoby = fJacoby;
	ci.fBeavers = fBeavers;
	ci.nMatchTo = ci.anScore[0] = ci.anScore[1] = 0;
	ci.fCrawford = false;
	ci.bgv = bgv;

	ci.arGammonPrice = (fJacoby && fCubeOwner == -1) ? [0,0,0,0] : [1,1,1,1];
}

function SetCubeInfoMatch() {
	console.error('Set info match not implemented');
}

function CalculateHalfInputs(anBoard, anBoardOpp, afInput) {
    let i, j, k, l, nOppBack, n, aHit = new Int32Array(39), nBoard;

    /* aanCombination[n] -
     * How many ways to hit from a distance of n pips.
     * Each number is an index into aIntermediate below. 
     */
    const aanCombination = [
        new Int32Array([0, -1, -1, -1, -1]),    /*  1 */
        new Int32Array([1, 2, -1, -1, -1]),     /*  2 */
        new Int32Array([3, 4, 5, -1, -1]),      /*  3 */
        new Int32Array([6, 7, 8, 9, -1]),       /*  4 */
        new Int32Array([10, 11, 12, -1, -1]),   /*  5 */
        new Int32Array([13, 14, 15, 16, 17]),   /*  6 */
        new Int32Array([18, 19, 20, -1, -1]),   /*  7 */
        new Int32Array([21, 22, 23, 24, -1]),   /*  8 */
        new Int32Array([25, 26, 27, -1, -1]),   /*  9 */
        new Int32Array([28, 29, -1, -1, -1]),   /* 10 */
        new Int32Array([30, -1, -1, -1, -1]),   /* 11 */
        new Int32Array([31, 32, 33, -1, -1]),   /* 12 */
        new Int32Array([-1, -1, -1, -1, -1]),   /* 13 */
        new Int32Array([-1, -1, -1, -1, -1]),   /* 14 */
        new Int32Array([34, -1, -1, -1, -1]),   /* 15 */
        new Int32Array([35, -1, -1, -1, -1]),   /* 16 */
        new Int32Array([-1, -1, -1, -1, -1]),   /* 17 */
        new Int32Array([36, -1, -1, -1, -1]),   /* 18 */
        new Int32Array([-1, -1, -1, -1, -1]),   /* 19 */
        new Int32Array([37, -1, -1, -1, -1]),   /* 20 */
        new Int32Array([-1, -1, -1, -1, -1]),   /* 21 */
        new Int32Array([-1, -1, -1, -1, -1]),   /* 22 */
        new Int32Array([-1, -1, -1, -1, -1]),   /* 23 */
        new Int32Array([38, -1, -1, -1, -1])    /* 24 */
    ];

    /* One way to hit */
	/* if true, all intermediate points (if any) are required;
		* if false, one of two intermediate points are required.
		* Set to true for a direct hit, but that can be checked with
		* nFaces == 1,
		*/

	/* Intermediate points required */
	/* Number of faces used in hit (1 to 4) */
	/* Number of pips used to hit */

	function inter(fAll, anIntermediate, nFaces, nPips) {
		return { fAll, anIntermediate: new Int32Array(anIntermediate), nFaces, nPips };
	}

    let pi;
    /* All ways to hit */
    const aIntermediate = [
        inter(1, [0, 0, 0], 1, 1),   /*  0: 1x hits 1 */
        inter(1, [0, 0, 0], 1, 2),   /*  1: 2x hits 2 */
        inter(1, [1, 0, 0], 2, 2),   /*  2: 11 hits 2 */
        inter(1, [0, 0, 0], 1, 3),   /*  3: 3x hits 3 */
        inter(0, [1, 2, 0], 2, 3),   /*  4: 21 hits 3 */
        inter(1, [1, 2, 0], 3, 3),   /*  5: 11 hits 3 */
        inter(1, [0, 0, 0], 1, 4),   /*  6: 4x hits 4 */
        inter(0, [1, 3, 0], 2, 4),   /*  7: 31 hits 4 */
        inter(1, [2, 0, 0], 2, 4),   /*  8: 22 hits 4 */
        inter(1, [1, 2, 3], 4, 4),   /*  9: 11 hits 4 */
        inter(1, [0, 0, 0], 1, 5),   /* 10: 5x hits 5 */
        inter(0, [1, 4, 0], 2, 5),   /* 11: 41 hits 5 */
        inter(0, [2, 3, 0], 2, 5),   /* 12: 32 hits 5 */
        inter(1, [0, 0, 0], 1, 6),   /* 13: 6x hits 6 */
        inter(0, [1, 5, 0], 2, 6),   /* 14: 51 hits 6 */
        inter(0, [2, 4, 0], 2, 6),   /* 15: 42 hits 6 */
        inter(1, [3, 0, 0], 2, 6),   /* 16: 33 hits 6 */
        inter(1, [2, 4, 0], 3, 6),   /* 17: 22 hits 6 */
        inter(0, [1, 6, 0], 2, 7),   /* 18: 61 hits 7 */
        inter(0, [2, 5, 0], 2, 7),   /* 19: 52 hits 7 */
        inter(0, [3, 4, 0], 2, 7),   /* 20: 43 hits 7 */
        inter(0, [2, 6, 0], 2, 8),   /* 21: 62 hits 8 */
        inter(0, [3, 5, 0], 2, 8),   /* 22: 53 hits 8 */
        inter(1, [4, 0, 0], 2, 8),   /* 23: 44 hits 8 */
        inter(1, [2, 4, 6], 4, 8),   /* 24: 22 hits 8 */
        inter(0, [3, 6, 0], 2, 9),   /* 25: 63 hits 9 */
        inter(0, [4, 5, 0], 2, 9),   /* 26: 54 hits 9 */
        inter(1, [3, 6, 0], 3, 9),   /* 27: 33 hits 9 */
        inter(0, [4, 6, 0], 2, 10),  /* 28: 64 hits 10 */
        inter(1, [5, 0, 0], 2, 10),  /* 29: 55 hits 10 */
        inter(0, [5, 6, 0], 2, 11),  /* 30: 65 hits 11 */
        inter(1, [6, 0, 0], 2, 12),  /* 31: 66 hits 12 */
        inter(1, [4, 8, 0], 3, 12),  /* 32: 44 hits 12 */
        inter(1, [3, 6, 9], 4, 12),  /* 33: 33 hits 12 */
        inter(1, [5, 10, 0], 3, 15), /* 34: 55 hits 15 */
        inter(1, [4, 8, 12], 4, 16), /* 35: 44 hits 16 */
        inter(1, [6, 12, 0], 3, 18), /* 36: 66 hits 18 */
        inter(1, [5, 10, 15], 4, 20),        /* 37: 55 hits 20 */
        inter(1, [6, 12, 18], 4, 24) /* 38: 66 hits 24 */
    ];

    /* aaRoll[n] - All ways to hit with the n'th roll
     * Each entry is an index into aIntermediate above.
     */

    const aaRoll = [
        new Int32Array([0, 2, 5, 9]),           /* 11 */
        new Int32Array([1, 8, 17, 24]),         /* 22 */
        new Int32Array([3, 16, 27, 33]),        /* 33 */
        new Int32Array([6, 23, 32, 35]),        /* 44 */
        new Int32Array([10, 29, 34, 37]),       /* 55 */
        new Int32Array([13, 31, 36, 38]),       /* 66 */
        new Int32Array([0, 1, 4, -1]),          /* 21 */
        new Int32Array([0, 3, 7, -1]),          /* 31 */
        new Int32Array([1, 3, 12, -1]),         /* 32 */
        new Int32Array([0, 6, 11, -1]),         /* 41 */
        new Int32Array([1, 6, 15, -1]),         /* 42 */
        new Int32Array([3, 6, 20, -1]),         /* 43 */
        new Int32Array([0, 10, 14, -1]),        /* 51 */
        new Int32Array([1, 10, 19, -1]),        /* 52 */
        new Int32Array([3, 10, 22, -1]),        /* 53 */
        new Int32Array([6, 10, 26, -1]),        /* 54 */
        new Int32Array([0, 13, 18, -1]),        /* 61 */
        new Int32Array([1, 13, 21, -1]),        /* 62 */
        new Int32Array([3, 13, 25, -1]),        /* 63 */
        new Int32Array([6, 13, 28, -1]),        /* 64 */
        new Int32Array([10, 13, 30, -1])        /* 65 */
	];

    /* One roll stat */

    

    {
        let n = 0;

        for (nOppBack = 24; nOppBack >= 0; --nOppBack) {
            if (anBoardOpp[nOppBack]) {
                break;
            }
        }

        nOppBack = 23 - nOppBack;

        for (i = nOppBack + 1; i < 25; i++)
            if (anBoard[i])
                n += (i + 1 - nOppBack) * anBoard[i];

        // g_assert(n);

        afInput[I_BREAK_CONTACT] = n / (15 + 152.0);
    }
    {
        let p = 0;

        for (i = 0; i < nOppBack; i++) {
            if (anBoard[i])
                p += (i + 1) * anBoard[i];
        }

        afInput[I_FREEPIP] = p / 100.0;
    }

    {
        let t = 0;
        let no = 0;

        let m = (nOppBack >= 11) ? nOppBack : 11;

        t += 24 * anBoard[24];
        no += anBoard[24];

        for (i = 23; i > m; --i) {
            if (anBoard[i] && anBoard[i] != 2) {
                let n = ((anBoard[i] > 2) ? (anBoard[i] - 2) : 1);
                no += n;
                t += i * n;
            }
        }

        for (; i >= 6; --i) {
            if (anBoard[i]) {
                let n = anBoard[i];
                no += n;
                t += i * n;
            }
        }

        for (i = 5; i >= 0; --i) {
            if (anBoard[i] > 2) {
                t += i * (anBoard[i] - 2);
                no += (anBoard[i] - 2);
            } else if (anBoard[i] < 2) {
                let n = (2 - anBoard[i]);

                if (no >= n) {
                    t -= i * n;
                    no -= n;
                }
            }
        }

        afInput[I_TIMING] = t / 100.0;
    }

    /* Back chequer */

    {
        let nBack;

        for (nBack = 24; nBack >= 0; --nBack) {
            if (anBoard[nBack]) {
                break;
            }
        }

        afInput[I_BACK_CHEQUER] = nBack / 24.0;

        /* Back anchor */

        for (i = ((nBack == 24) ? 23 : nBack); i >= 0; --i) {
            if (anBoard[i] >= 2) {
                break;
            }
        }

        afInput[I_BACK_ANCHOR] = i / 24.0;

        /* Forward anchor */

        n = 0;
        for (j = 18; j <= i; ++j) {
            if (anBoard[j] >= 2) {
                n = 24 - j;
                break;
            }
        }

        if (n == 0) {
            for (j = 17; j >= 12; --j) {
                if (anBoard[j] >= 2) {
                    n = 24 - j;
                    break;
                }
            }
        }

        afInput[I_FORWARD_ANCHOR] = n == 0 ? 2.0 : n / 6.0;
    }


    /* Piploss */

    nBoard = 0;
    for (i = 0; i < 6; i++)
        if (anBoard[i])
            nBoard++;

	aHit.fill(0);

    /* for every point we'd consider hitting a blot on, */

    for (i = (nBoard > 2) ? 23 : 21; i >= 0; i--)
        /* if there's a blot there, then */

        if (anBoardOpp[i] == 1)
            /* for every point beyond */

            for (j = 24 - i; j < 25; j++)
                /* if we have a hitter and are willing to hit */

                if (anBoard[j] && !(j < 6 && anBoard[j] == 2))
                    /* for every roll that can hit from that point */

                    for (n = 0; n < 5; n++) {
                        if (aanCombination[j - 24 + i][n] == -1)
                            break;

                        /* find the intermediate points required to play */

                        pi = aIntermediate[aanCombination[j - 24 + i][n]];

						let cannot_hit = false;

                        if (pi.fAll) {
                            /* if nFaces is 1, there are no intermediate points */

                            if (pi.nFaces > 1) {
                                /* all the intermediate points are required */

                                for (k = 0; k < 3 && pi.anIntermediate[k] > 0; k++)
                                    if (anBoardOpp[i - pi.anIntermediate[k]] > 1) {
                                        /* point is blocked; look for other hits */
                                        cannot_hit = true;
										break;
									}
                            }
                        } else {
                            /* either of two points are required */

                            if (anBoardOpp[i - pi.anIntermediate[0]] > 1 && anBoardOpp[i - pi.anIntermediate[1]] > 1) {
                                /* both are blocked; look for other hits */
                                cannot_hit = true;
                            }
                        }

                        /* enter this shot as available */

						if (!cannot_hit)
							aHit[aanCombination[j - 24 + i][n]] |= 1 << j;
       
                    }

	/* number of chequers this roll hits */
	/* count of pips this roll hits */

	const aRoll = new Array(21);
	for (i = 0; i < aRoll.length; ++i) 
		aRoll[i] = { nChequers: 0, nPips: 0 };

    // memset(aRoll, 0, sizeof(aRoll));

    if (!anBoard[24]) {
        /* we're not on the bar; for each roll, */

        for (i = 0; i < 21; i++) {
            n = -1;             /* (hitter used) */

            /* for each way that roll hits, */
            for (j = 0; j < 4; j++) {
                let r = aaRoll[i][j];

                if (r < 0)
                    break;

                if (!aHit[r])
                    continue;

                pi = aIntermediate[r];

                if (pi.nFaces == 1) {
                    /* direct shot */
                    k = msb32(aHit[r]);
                    /* select the most advanced blot; if we still have
                     * a chequer that can hit there */

                    if (n != k || anBoard[k] > 1)
                        aRoll[i].nChequers++;

                    n = k;

                    if (k - pi.nPips + 1 > aRoll[i].nPips)
                        aRoll[i].nPips = k - pi.nPips + 1;

                    /* if rolling doubles, check for multiple
                     * direct shots */

                    if (aaRoll[i][3] >= 0 && aHit[r] & ~(1 << k))
                        aRoll[i].nChequers++;

                } else {
                    /* indirect shot */
                    if (!aRoll[i].nChequers)
                        aRoll[i].nChequers = 1;

                    /* find the most advanced hitter */

                    k = msb32(aHit[r]);

                    if (k - pi.nPips + 1 > aRoll[i].nPips)
                        aRoll[i].nPips = k - pi.nPips + 1;

                    /* check for blots hit on intermediate points */

                    for (l = 0; l < 3 && pi.anIntermediate[l] > 0; l++)
                        if (anBoardOpp[23 - k + pi.anIntermediate[l]] == 1) {

                            aRoll[i].nChequers++;
                            break;
                        }
                }
            }
        }
    } else if (anBoard[24] == 1) {
        /* we have one on the bar; for each roll, */

        for (i = 0; i < 21; i++) {
            n = 0;              /* (free to use either die to enter) */

            for (j = 0; j < 4; j++) {
                let r = aaRoll[i][j];

                if (r < 0)
                    break;

                if (!aHit[r])
                    continue;

                pi = aIntermediate[r];

                if (pi.nFaces == 1) {
                    /* direct shot */

                    /* FIXME: There must be a more profitable way to use
                     * the possibility of finding the msb quickly,
                     * but I don't understand the code below. */
                    for (k = 24; k > 0; k--) {
                        if (aHit[r] & (1 << k)) {
                            /* if we need this die to enter, we can't hit elsewhere */

                            if (n && k != 24)
                                break;

                            /* if this isn't a shot from the bar, the
                             * other die must be used to enter */

                            if (k != 24) {
                                let npip = aIntermediate[aaRoll[i][1 - j]].nPips;

                                if (anBoardOpp[npip - 1] > 1)
                                    break;

                                n = 1;
                            }

                            aRoll[i].nChequers++;

                            if (k - pi.nPips + 1 > aRoll[i].nPips)
                                aRoll[i].nPips = k - pi.nPips + 1;
                        }
                    }
                } else {
                    /* indirect shot -- consider from the bar only */
                    if (!(aHit[r] & (1 << 24)))
                        continue;

                    if (!aRoll[i].nChequers)
                        aRoll[i].nChequers = 1;

                    if (25 - pi.nPips > aRoll[i].nPips)
                        aRoll[i].nPips = 25 - pi.nPips;

                    /* check for blots hit on intermediate points */
                    for (k = 0; k < 3 && pi.anIntermediate[k] > 0; k++)
                        if (anBoardOpp[pi.anIntermediate[k] + 1] == 1) {

                            aRoll[i].nChequers++;
                            break;
                        }
                }
            }
        }
    } else {
        /* we have more than one on the bar --
         * count only direct shots from point 24 */

        for (i = 0; i < 21; i++) {
            /* for the first two ways that hit from the bar */

            for (j = 0; j < 2; j++) {
                let r = aaRoll[i][j];

                if (!(aHit[r] & (1 << 24)))
                    continue;

                pi = aIntermediate + r;

                /* only consider direct shots */

                if (pi.nFaces != 1)
                    continue;

                aRoll[i].nChequers++;

                if (25 - pi.nPips > aRoll[i].nPips)
                    aRoll[i].nPips = 25 - pi.nPips;
            }
        }
    }

    {
        let np = 0
        	, n1 = 0
        	, n2 = 0
			, nc, ni
			;

        for (i = 0; i < 6; i++) {
            nc = aRoll[i].nChequers;

            np += aRoll[i].nPips;

            if (nc > 0) {
                n1 += 1;

                if (nc > 1) {
                    n2 += 1;
                }
            }
        }

        for (; i < 21; i++) {
            nc = aRoll[i].nChequers;

            np += aRoll[i].nPips * 2;

            if (nc > 0) {
                n1 += 2;

                if (nc > 1) {
                    n2 += 2;
                }
            }
        }

        afInput[I_PIPLOSS] = np / (12.0 * 36.0);

        afInput[I_P1] = n1 / 36.0;
        afInput[I_P2] = n2 / 36.0;
    }

    afInput[I_BACKESCAPES] = Escapes(anBoard, 23 - nOppBack) / 36.0;

    afInput[I_BACKRESCAPES] = Escapes1(anBoard, 23 - nOppBack) / 36.0;

    for (n = 36, i = 15; i < 24 - nOppBack; i++)
        if ((j = Escapes(anBoard, i)) < n)
            n = j;

    afInput[I_ACONTAIN] = (36 - n) / 36.0;
    afInput[I_ACONTAIN2] = afInput[I_ACONTAIN] * afInput[I_ACONTAIN];

    if (nOppBack < 0) {
        /* restart loop, point 24 should not be included */
        i = 15;
        n = 36;
    }

    for (; i < 24; i++)
        if ((j = Escapes(anBoard, i)) < n)
            n = j;


    afInput[I_CONTAIN] = (36 - n) / 36.0;
    afInput[I_CONTAIN2] = afInput[I_CONTAIN] * afInput[I_CONTAIN];

    for (n = 0, i = 6; i < 25; i++)
        if (anBoard[i])
            n += (i - 5) * anBoard[i] * Escapes(anBoardOpp, i);

    afInput[I_MOBILITY] = n / 3600.0;

    j = 0;
    n = 0;
    for (i = 0; i < 25; i++) {
        let ni = anBoard[i];

        if (ni) {
            j += ni;
            n += i * ni;
        }
    }

    if (j) {
        n = (n + j - 1) / j;
    }

    j = 0;
    for (k = 0, i = n + 1; i < 25; i++) {
        let ni = anBoard[i];

        if (ni) {
            j += ni;
            k += ni * (i - n) * (i - n);
        }
    }

    if (j) {
        k = (k + j - 1) / j;
    }

    afInput[I_MOMENT2] = k / 400.0;

    if (anBoard[24] > 0) {
        let loss = 0;
        let two = anBoard[24] > 1;

        for (i = 0; i < 6; ++i) {
            if (anBoardOpp[i] > 1) {
                /* any double loses */

                loss += 4 * (i + 1);

                for (j = i + 1; j < 6; ++j) {
                    if (anBoardOpp[j] > 1) {
                        loss += 2 * (i + j + 2);
                    } else {
                        if (two) {
                            loss += 2 * (i + 1);
                        }
                    }
                }
            } else {
                if (two) {
                    for (j = i + 1; j < 6; ++j) {
                        if (anBoardOpp[j] > 1) {
                            loss += 2 * (j + 1);
                        }
                    }
                }
            }
        }

        afInput[I_ENTER] = loss / (36.0 * (49.0 / 6.0));
    } else {
        afInput[I_ENTER] = 0.0;
    }

    n = 0;
    for (i = 0; i < 6; i++) {
        n += anBoardOpp[i] > 1;
    }

    afInput[I_ENTER2] = (36 - (n - 6) * (n - 6)) / 36.0;

    {
        let pa = -1
        	, w = 0
        	, tot = 0
        	, np;

        for (np = 23; np > 0; --np) {
            if (anBoard[np] >= 2) {
                if (pa == -1) {
                    pa = np;
                    continue;
                }

                {
                    let d = pa - np;

                    const ac = new Int32Array([ 11, 11, 11, 11, 11, 11, 11,
                        6, 5, 4, 3, 2,
                        0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
					]);

                    w += ac[d] * anBoard[pa];
                    tot += anBoard[pa];
                }
            }
        }

        if (tot) {
            afInput[I_BACKBONE] = 1 - (w / (tot * 11.0));
        } else {
            afInput[I_BACKBONE] = 0;
        }
    }

    {
        let nAc = 0;

        for (i = 18; i < 24; ++i) {
            if (anBoard[i] > 1) {
                ++nAc;
            }
        }

        afInput[I_BACKG] = 0.0;
        afInput[I_BACKG1] = 0.0;

        if (nAc >= 1) {
            let tot = 0;
            for (i = 18; i < 25; ++i) {
                tot += anBoard[i];
            }

            if (nAc > 1) {
                /* g_assert( tot >= 4 ); */

                afInput[I_BACKG] = (tot - 3) / 4.0;
            } else if (nAc == 1) {
                afInput[I_BACKG1] = tot / 8.0;
            }
        }
    }
}

function CalculateRaceInputs(anBoard, inputs) {
    let side;

    for (side = 0; side < 2; ++side) {
        let i, k;

        let board = anBoard[side];
        let afInput = inputs.subarray(side * HALF_RACE_INPUTS);

        let menOff = 15;

        {
            // g_assert(board[23] == 0 && board[24] == 0);
        }

        /* Points */
        for (i = 0; i < 23; ++i) {
            const nc = board[i];

            k = i * 4;

            menOff -= nc;

            afInput[k++] = (nc == 1) ? 1.0 : 0.0;
            afInput[k++] = (nc == 2) ? 1.0 : 0.0;
            afInput[k++] = (nc >= 3) ? 1.0 : 0.0;
            afInput[k] = nc > 3 ? (nc - 3) / 2.0 : 0.0;
        }

        /* Men off */
        for (k = 0; k < 14; ++k) {
            afInput[RI_OFF + k] = (menOff == (k + 1)) ? 1.0 : 0.0;
        }

        {
            let nCross = 0;

            for (k = 1; k < 4; ++k) {
                for (i = 6 * k; i < 6 * k + 6; ++i) {
                    const nc = board[i];

                    if (nc) {
                        nCross += nc * k;
                    }
                }
            }

            afInput[RI_NCROSS] = nCross / 10.0;
        }
    }
}

/* baseInputs() is now in lib/inputs.c */

function menOffAll(anBoard, afInput) {
    /* Men off */
    let menOff = 15
		, i;

    for (i = 0; i < 25; i++) {
        menOff -= anBoard[i];
    }

    if (menOff <= 5) {
        afInput[0] = menOff ? menOff / 5.0 : 0.0;
        afInput[1] = 0.0;
        afInput[2] = 0.0;
    } else if (menOff <= 10) {
        afInput[0] = 1.0;
        afInput[1] = (menOff - 5) / 5.0;
        afInput[2] = 0.0;
    } else {
        afInput[0] = 1.0;
        afInput[1] = 1.0;
        afInput[2] = (menOff - 10) / 5.0;
    }
}

function menOffNonCrashed(anBoard, afInput) {
    let menOff = 15
    	, i;

    for (i = 0; i < 25; ++i) {
        menOff -= anBoard[i];
    }
    {
        // g_assert(menOff <= 8);
    }

    if (menOff <= 2) {
        afInput[0] = menOff ? menOff / 3.0 : 0.0;
        afInput[1] = 0.0;
        afInput[2] = 0.0;
    } else if (menOff <= 5) {
        afInput[0] = 1.0;
        afInput[1] = (menOff - 3) / 3.0;
        afInput[2] = 0.0;
    } else {
        afInput[0] = 1.0;
        afInput[1] = 1.0;
        afInput[2] = (menOff - 6) / 3.0;
    }

}

/* Calculates contact neural net inputs from the board position. */

function CalculateContactInputs(anBoard, arInput)
{
    baseInputs(anBoard, arInput);

    {
        let b = arInput.subarray(MINPPERPOINT * 25 * 2);

        /* I accidentally switched sides (0 and 1) when I trained the net */
        menOffNonCrashed(anBoard[0], b.subarray(I_OFF1));

        CalculateHalfInputs(anBoard[1], anBoard[0], b);
    }

    {
        let b = arInput.subarray((MINPPERPOINT * 25 * 2 + MORE_INPUTS));

        menOffNonCrashed(anBoard[1], b.subarray(I_OFF1));

        CalculateHalfInputs(anBoard[0], anBoard[1], b);
    }
}

/* Calculates crashed neural net inputs from the board position. */

function CalculateCrashedInputs(anBoard, arInput)
{
    baseInputs(anBoard, arInput);

    {
        let b = arInput.subarray(MINPPERPOINT * 25 * 2);

        menOffAll(anBoard[1], b.subarray(I_OFF1));

        CalculateHalfInputs(anBoard[1], anBoard[0], b);
    }

    {
        let b = arInput.subarray((MINPPERPOINT * 25 * 2 + MORE_INPUTS));

        menOffAll(anBoard[0], b.subarray(I_OFF1));

        CalculateHalfInputs(anBoard[0], anBoard[1], b);
    }
}

function FindnSaveBestMoves(ml, nDice0, nDice1, anBoard, keyMove, rThr, ci, ec, aamf) {

	let i, nMoves, m, mFilters, nMaxPly = 0, cOldMoves, finished = false;

	/* Find all moves -- note that pml contains internal pointers to static
     * data, so we can't call GenerateMoves again (or anything that calls
     * it, such as ScoreMoves at more than 0 plies) until we have saved
     * the moves we want to keep in amCandidates. */
	GenerateMoves(ml, anBoard, nDice0, nDice1, false);

	if (ml.cMoves == 0) {
        /* no legal moves */
        ml.amMoves = null;
        return 0;
    }

	nMoves = ml.cMoves;

	mFilters = (ec.nPlies > 0 && ec.nPlies <= MAX_FILTER_PLIES) ?
        aamf[ec.nPlies - 1] : aamf[MAX_FILTER_PLIES - 1];

	const NullFilter = { Accept: 0, Extra: 0, Threshold: 0 };

	for (let iPly = 0; iPly < ec.nPlies; iPly++) {

		const mFilter = (iPly < MAX_FILTER_PLIES) ? mFilters[iPly] : NullFilter;

		let k;

		if (mFilter.Accept < 0) {
			continue;
		}

		if (ScoreMoves(ml, ci, ec, iPly) < 0) {
			ml.cMoves = 0;
			ml.amMoves = null;
			return -1;
		}

		ml.amMoves.sort(CompareMoves);
		ml.iMoveBest = 0;

		k = ml.cMoves;
		/* we check for mFilter->Accept < 0 above */
		ml.cMoves = Math.min(mFilter.Accept, ml.cMoves);

		{
			let limit = Math.min(k, ml.cMoves + mFilter.Extra);

			for ( /**/; ml.cMoves < limit; ++ml.cMoves) {
				if (ml.amMoves[ml.cMoves].rScore < ml.amMoves[0].rScore - mFilter.Threshold) {
					break;
				}
			}
		}

		nMaxPly = iPly;

		if (ml.cMoves == 1 && mFilter.Accept != 1) {
			/* if there is only one move to evaluate there is no need to continue */
			finished = true;
			break;
		}


	}

	/* evaluate moves on top ply */

	if (!finished) {


		if (ScoreMoves(ml, ci, ec, ec.nPlies) < 0) {
			ml.cMoves = 0;
			ml.amMoves = null;
			return -1;
		}

		nMaxPly = ec.nPlies;

		/* Resort the moves, in case the new evaluation reordered them. */
		// todo: sort to cMoves
		ml.amMoves.sort(CompareMoves);
		ml.iMoveBest = 0;

	}

	/* set the proper size of the movelist */

//finished:

	cOldMoves = ml.cMoves;
	ml.cMoves = nMoves;

	/* Make sure that keyMove and top move are both  
		* evaluated at the deepest ply. */
	if (keyMove) {

		let fResort = false;

		for (i = 0; i < ml.cMoves; i++)
			if (EqualKeys(keyMove, ml.amMoves[i].key)) {

				/* ensure top move is evaluted at deepest ply */

				if (ml.amMoves[i].esMove.ec.nPlies < nMaxPly) {
					ScoreMove(null, ml.amMoves[i], ci, ec, nMaxPly);
					fResort = true;
				}

				if ((Math.abs(ml.amMoves[i].rScore - ml.amMoves[0].rScore) > rThr) && (nMaxPly < ec.nPlies)) {

					/* this is en error/blunder: re-analyse at top-ply */

					ScoreMove(null, ml.amMoves[0], ci, ec, ec.nPlies);
					ScoreMove(null, ml.amMoves[i], ci, ec, ec.nPlies);
					cOldMoves = 1;      /* only one move scored at deepest ply */
					fResort = true;

				}

				/* move it up to the other moves evaluated on nMaxPly */

				if (fResort && ec.nPlies) {
					let m, j;

					m = ml.amMoves[i];

					for (j = i - 1; j >= cOldMoves; --j)
						ml.amMoves[j + 1] = ml.amMoves[j];

					ml.amMoves[cOldMoves] = m;


					/* reorder moves evaluated on nMaxPly */
					ml.amMoves.sort(CompareMoves);

				}
				break;
			}
	}

	return 0
}

function FindBestMoveInEval(nnStates, nDice0, nDice1, anBoardIn,
	anBoardOut, ci, ec) {

	let i
		, ml = initMoveList()
		, evalClass = PositionClass.CLASS_OVER
		, bmovesi = new Uint32Array(MAX_PRUNE_MOVES)
		, prune_moves;
	// movelist ml;
	// positionclass evalClass = PositionClass.CLASS_OVER;
	// unsigned int bmovesi[MAX_PRUNE_MOVES];
	// unsigned int prune_moves;

	GenerateMoves(ml, anBoardIn, nDice0, nDice1, false);

	// console.debug('Find best move in eval', ml.cMoves);

	if (ml.cMoves == 0) {
		/* no legal moves */
		return;
	}

	if (ml.cMoves == 1) {
		/* forced move */
		ml.iMoveBest = 0;
		PositionFromKey(anBoardOut, ml.amMoves[ml.iMoveBest].key);
		return;
	}

	/* LogCube() is floor(log2()) */
	prune_moves = MIN_PRUNE_MOVES + LogCube(ml.cMoves);

	if (ml.cMoves <= prune_moves) {
		ScoreMoves(ml, ci, ec, 0);
		PositionFromKey(anBoardOut, ml.amMoves[ml.iMoveBest].key);
		return;
	}

	ci.fMove = 1 - ci.fMove;

	const arInput = new Float32Array(NUM_PRUNING_INPUTS)
		, arOutput = new Float32Array(NUM_OUTPUTS)
		;

	for (i = 0; i < ml.cMoves; i++) {
		let pc, ec = newCacheNode(), l;
		
		/* declared volatile to avoid wrong compiler optimization
		* on some gcc systems. Remove with great care. */
		let m = ml.amMoves[i];

		PositionFromKeySwapped(anBoardOut, m.key);

		pc = ClassifyPosition(anBoardOut, VARIATION_STANDARD);
		if (i == 0) {
			if (pc < PositionClass.CLASS_RACE)
				break;
			evalClass = pc;
		} else if (pc != evalClass)
			break;

		CopyKey(m.key, ec.key);
		ec.nEvalContext = 0;
		if ((l = CacheLookup(cpEval, ec, arOutput, null)) != CACHEHIT) {
			baseInputs(anBoardOut, arInput);
			{
				const nets = [ nnpRace, nnpCrashed, nnpContact ];
				const n = nets[pc - PositionClass.CLASS_RACE];
				if (nnStates)
					nnStates[pc - PositionClass.CLASS_RACE].state = (i == 0) ? NNSTATE_INCREMENTAL : NNSTATE_DONE;
				NeuralNetEvaluate(n, arInput, arOutput, nnStates);
				if (pc == PositionClass.CLASS_RACE)
					/* special evaluation of backgammons
					* overrides net output */
					EvalRaceBG(anBoardOut, arOutput, VARIATION_STANDARD);

				SanityCheck(anBoardOut, arOutput);
			}
			ec.ar.set(arOutput);
			ec.ar[5] = 0;
			CacheAdd(cpEval, ec, l);
		}
		m.rScore = UtilityME(arOutput, ci);
		if (i < prune_moves) {
			bmovesi[i] = i;
			if (m.rScore > ml.amMoves[bmovesi[0]].rScore) {
				bmovesi[i] = bmovesi[0];
				bmovesi[0] = i;
			}
		} else if (m.rScore < ml.amMoves[bmovesi[0]].rScore) {
			let m = 0, k;
			bmovesi[0] = i;
			for (k = 1; k < prune_moves; ++k) {
				if (ml.amMoves[bmovesi[k]].rScore > ml.amMoves[bmovesi[m]].rScore) {
					m = k;
				}
			}
			bmovesi[0] = bmovesi[m];
			bmovesi[m] = i;
		}
	}

	ci.fMove = 1 - ci.fMove;

	if (i == ml.cMoves)
		ScoreMovesPruned(ml, ci, ec, bmovesi, prune_moves);
	else
		ScoreMoves(ml, ci, ec, 0);

	PositionFromKey(anBoardOut, ml.amMoves[ml.iMoveBest].key);
}

function FindBestMovePlied(anMove, nDice0, nDice1,
	anBoard,
	ci, ectx, nPlies,
	aamf) {

	// todo: bitields ?
	const ec = Object.clone(ectx);
	const ml = {
		cMoves: 0, cMaxMoves: 0, cMaxPips: 0,
		iMoveBest: 0, rBestScore: 0,
		amMoves: null
	};
	let i;

	ec.nPlies = nPlies;

	if (anMove)
		for (i = 0; i < 8; ++i)
			anMove[i] = -1;

	if (FindnSaveBestMoves(ml, nDice0, nDice1, anBoard, null, 0.0, ci, ec, aamf) < 0) {
		return -1;
	}

	if (anMove) {
		for (i = 0; i < ml.cMaxMoves * 2; i++)
			anMove[i] = ml.amMoves[ml.iMoveBest].anMove[i];
	}

	if (ml.cMoves)
		PositionFromKey(anBoard, ml.amMoves[ml.iMoveBest].key);

	return ml.cMaxMoves * 2;
}

function EvaluatePosition(nnStates, anBoard, arOutput, ci, ec) {

	const pc = ClassifyPosition(anBoard, ci.bgv);

	return EvaluatePositionCache(nnStates, anBoard, arOutput, ci, ec ? ec : ecBasic, ec ? ec.nPlies : 0, pc);
}

function ScoreMove(nnStates, m, cinfo, ec, nPlies) {

	var anBoardTemp =  initBoard()
		, arEval = new Float32Array(7)
		, ci = Object.clone(cinfo);
		;

    PositionFromKeySwapped(anBoardTemp, m.key);

    /* swap fMove in cubeinfo */
    ci.fMove = 1 - ci.fMove;

    if (GeneralEvaluationEPlied(nnStates, arEval, anBoardTemp, ci, ec, nPlies))
        return -1;

	// console.debug('Generated output:', nPlies, Array.from(arEval));

    InvertEvaluationR(arEval, ci);

    if (ci.nMatchTo)
        arEval[OUTPUT_CUBEFUL_EQUITY] = mwc2eq(arEval[OUTPUT_CUBEFUL_EQUITY], ci);

    /* Save evaluations */
	m.arEvalMove = arEval;
    //memcpy(pm->arEvalMove, arEval, NUM_ROLLOUT_OUTPUTS * sizeof(float));

    /* Save evaluation setup */
    m.esMove.et = EvalType.EVAL_EVAL;
    m.esMove.ec = Object.clone(ec);
    m.esMove.ec.nPlies = nPlies;

    /* Score for move:
     * rScore is the primary score (cubeful/cubeless)
     * rScore2 is the secondary score (cubeless) */
    m.rScore = (ec.fCubeful) ? arEval[OUTPUT_CUBEFUL_EQUITY] : arEval[OUTPUT_EQUITY];
    m.rScore2 = arEval[OUTPUT_EQUITY];

    return 0;
}

function GeneralEvaluationEPlied(nnStates, arOutput, anBoard, ci, ec, nPlies) {

	if (ec.fCubeful) {

		if (GeneralEvaluationEPliedCubeful(nnStates, arOutput, anBoard, ci, ec, nPlies))
			return -1;

	} else {
		if (EvaluatePositionCache(nnStates, anBoard, arOutput, ci, ec, nPlies, ClassifyPosition(anBoard, ci.bgv)))
			return -1;

		arOutput[OUTPUT_EQUITY] = UtilityME(arOutput, ci);
		arOutput[OUTPUT_CUBEFUL_EQUITY] = 0.0;

	}

	return 0;

}

function SwapSides(anBoard) {

    let i, n;

    for (i = 0; i < 25; i++) {
        n = anBoard[0][i];
        anBoard[0][i] = anBoard[1][i];
        anBoard[1][i] = n;
    }
}

function MaxTurns(id) {
    let aus = [];
    let i;

    BearoffDist(bc1, id, null, null, null, aus, null);

    for (i = 31; i >= 0; i--) {
        if (aus[i])
            return i;
    }

    return -1;
}

function SanityCheck(anBoard, arOutput) {
    var i, j, nciq, ac = [0,0], anBack = [0,0], anCross = [0,0], anGammonCross = [1,1], anMaxTurns = [0,0], fContact;

    // g_assert(arOutput[OUTPUT_WIN] >= 0.0f && arOutput[OUTPUT_WIN] <= 1.0f);
    // g_assert(arOutput[OUTPUT_WINGAMMON] >= 0.0f && arOutput[OUTPUT_WINGAMMON] <= 1.0f);
    // g_assert(arOutput[OUTPUT_WINBACKGAMMON] >= 0.0f && arOutput[OUTPUT_WINBACKGAMMON] <= 1.0f);
    // g_assert(arOutput[OUTPUT_LOSEGAMMON] >= 0.0f && arOutput[OUTPUT_LOSEGAMMON] <= 1.0f);
    // g_assert(arOutput[OUTPUT_LOSEBACKGAMMON] >= 0.0f && arOutput[OUTPUT_LOSEBACKGAMMON] <= 1.0f);

    for (j = 0; j < 2; j++) {
        for (i = 0, nciq = 0; i < 6; i++)
            if (anBoard[j][i]) {
                anBack[j] = i;
                nciq += anBoard[j][i];
            }
        ac[j] = anCross[j] = nciq;

        for (i = 6, nciq = 0; i < 12; i++)
            if (anBoard[j][i]) {
                anBack[j] = i;
                nciq += anBoard[j][i];
            }
        ac[j] += nciq;
        anCross[j] += 2 * nciq;
        anGammonCross[j] += nciq;

        for (i = 12, nciq = 0; i < 18; i++)
            if (anBoard[j][i]) {
                anBack[j] = i;
                nciq += anBoard[j][i];
            }
        ac[j] += nciq;
        anCross[j] += 3 * nciq;
        anGammonCross[j] += 2 * nciq;

        for (i = 18, nciq = 0; i < 24; i++)
            if (anBoard[j][i]) {
                anBack[j] = i;
                nciq += anBoard[j][i];
            }
        ac[j] += nciq;
        anCross[j] += 4 * nciq;
        anGammonCross[j] += 3 * nciq;

        if (anBoard[j][24]) {
            anBack[j] = 24;
            ac[j] += anBoard[j][24];
            anCross[j] += 5 * anBoard[j][24];
            anGammonCross[j] += 4 * anBoard[j][24];
        }
    }

    fContact = anBack[0] + anBack[1] >= 24;

    if (!fContact) {
        for (i = 0; i < 2; i++)
            if (anBack[i] < 6 && bc1)
                anMaxTurns[i] = MaxTurns(PositionBearoff(anBoard[i], bc1.nPoints, bc1.nChequers));
            else
                anMaxTurns[i] = anCross[i] * 2;

        if (!anMaxTurns[1])
            anMaxTurns[1] = 1;

    }

    if (!fContact && anCross[0] > 4 * (anMaxTurns[1] - 1))
        /* Certain win */
        arOutput[OUTPUT_WIN] = 1.0;

    if (ac[0] < 15)
        /* Opponent has borne off; no gammons or backgammons possible */
        arOutput[OUTPUT_WINGAMMON] = arOutput[OUTPUT_WINBACKGAMMON] = 0.0;
    else if (!fContact) {
        if (anCross[1] > 8 * anGammonCross[0])
            /* Gammon impossible */
            arOutput[OUTPUT_WINGAMMON] = 0.0;
        else if (anGammonCross[0] > 4 * (anMaxTurns[1] - 1))
            /* Certain gammon */
            arOutput[OUTPUT_WINGAMMON] = 1.0;
        if (anBack[0] < 18)
            /* Backgammon impossible */
            arOutput[OUTPUT_WINBACKGAMMON] = 0.0;
    }

    if (!fContact && anCross[1] > 4 * anMaxTurns[0])
        /* Certain loss */
        arOutput[OUTPUT_WIN] = 0.0;

    if (ac[1] < 15)
        /* Player has borne off; no gammon or backgammon losses possible */
        arOutput[OUTPUT_LOSEGAMMON] = arOutput[OUTPUT_LOSEBACKGAMMON] = 0.0;
    else if (!fContact) {
        if (anCross[0] > 8 * anGammonCross[1] - 4)
            /* Gammon loss impossible */
            arOutput[OUTPUT_LOSEGAMMON] = 0.0;
        else if (anGammonCross[1] > 4 * anMaxTurns[0])
            /* Certain gammon loss */
            arOutput[OUTPUT_LOSEGAMMON] = 1.0;
        if (anBack[1] < 18)
            /* Backgammon impossible */
            arOutput[OUTPUT_LOSEBACKGAMMON] = 0.0;
    }

    /* gammons must be less than wins */
    if (arOutput[OUTPUT_WINGAMMON] > arOutput[OUTPUT_WIN]) {
        arOutput[OUTPUT_WINGAMMON] = arOutput[OUTPUT_WIN];
    }

    {
        let lose = 1.0 - arOutput[OUTPUT_WIN];
        if (arOutput[OUTPUT_LOSEGAMMON] > lose) {
            arOutput[OUTPUT_LOSEGAMMON] = lose;
        }
    }

    /* Backgammons cannot exceed gammons */
    if (arOutput[OUTPUT_WINBACKGAMMON] > arOutput[OUTPUT_WINGAMMON])
        arOutput[OUTPUT_WINBACKGAMMON] = arOutput[OUTPUT_WINGAMMON];

    if (arOutput[OUTPUT_LOSEBACKGAMMON] > arOutput[OUTPUT_LOSEGAMMON])
        arOutput[OUTPUT_LOSEBACKGAMMON] = arOutput[OUTPUT_LOSEGAMMON];

    if (fContact) {
        let noise = 1 / 10000.0;

        for (i = OUTPUT_WINGAMMON; i < NUM_OUTPUTS; ++i) {
            if (arOutput[i] < noise) {
                arOutput[i] = 0.0;
            }
        }
    }

}

function ClassifyPosition(anBoard, bgv) {
    let nOppBack = -1, nBack = -1;

    for (nOppBack = 24; nOppBack >= 0; --nOppBack) {
        if (anBoard[0][nOppBack]) {
            break;
        }
    }

    for (nBack = 24; nBack >= 0; --nBack) {
        if (anBoard[1][nBack]) {
            break;
        }
    }

    if (nBack < 0 || nOppBack < 0)
        return PositionClass.CLASS_OVER;

    /* special classes for hypergammon variants */

    switch (bgv) {
		case VARIATION_HYPERGAMMON_1:
		return PositionClass.CLASS_HYPERGAMMON1;

		case VARIATION_HYPERGAMMON_2:
		return PositionClass.CLASS_HYPERGAMMON2;

		case VARIATION_HYPERGAMMON_3:
		return PositionClass.CLASS_HYPERGAMMON3;

		case VARIATION_STANDARD:
		case VARIATION_NACKGAMMON:

			/* normal backgammon */

		if (nBack + nOppBack > 22) {

			/* contact position */

			const N = 6;

			for (let side = 0; side < 2; ++side) {
				let tot = 0;

				const board = anBoard[side];

				for (let i = 0; i < 25; ++i) {
					tot += board[i];
				}

				if (tot <= N) {
					return PositionClass.CLASS_CRASHED;
				} else {
					if (board[0] > 1) {
						if (tot <= (N + board[0])) {
							return PositionClass.CLASS_CRASHED;
						} else {
							if ((1 + tot - (board[0] + board[1]) <= N) && board[1] > 1) {
								return PositionClass.CLASS_CRASHED;
							}
						}
					} else {
						if (tot <= (N + (board[1] - 1))) {
							return PositionClass.CLASS_CRASHED;
						}
					}
				}
			}

			return PositionClass.CLASS_CONTACT;
		} else {

			// todo
			// if (isBearoff(pbc2, anBoard))
			// 	return PositionClass.CLASS_BEAROFF2;

			// if (isBearoff(pbcTS, anBoard))
			// 	return PositionClass.CLASS_BEAROFF_TS;

			// if (isBearoff(pbc1, anBoard))
			// 	return PositionClass.CLASS_BEAROFF1;

			// if (isBearoff(pbcOS, anBoard))
			// 	return PositionClass.CLASS_BEAROFF_OS;

			return PositionClass.CLASS_RACE;

		}

    }

    return PositionClass.CLASS_OVER;          /* for fussy compilers */
}



function GeneralEvaluationEPliedCubeful(nnStates, arOutput, anBoard, ci, ec, nPlies) {

	let arCubeful = [0.0];
	let arCi = [ci];

	if (EvaluatePositionCubeful3(nnStates, anBoard, arOutput, arCubeful, arCi, 1, ci, ec, nPlies, false))
		return -1;

	arOutput[OUTPUT_EQUITY] = UtilityME(arOutput, ci);
	arOutput[OUTPUT_CUBEFUL_EQUITY] = arCubeful[0];

	return 0;

}

function EvaluatePositionCubeful4(nnStates, anBoard,
                         arOutput,
                         arCubeful,
                         aciCubePos, cci,
                         ciMove, ec, nPlies, fTop)
{


    /* calculate cubeful equity */

    let i, ici, pc, r
		, ar = new Float32Array(NUM_OUTPUTS).fill(0)
		, arEquity = new Float32Array(4).fill(0)
		, rCubeX
		;
 

    const ciMoveOpp = initCubeInfo();

    // float *arCf = (float *) g_alloca(2 * cci * sizeof(float));
    // float *arCfTemp = (float *) g_alloca(2 * cci * sizeof(float));
    // cubeinfo *aci = (cubeinfo *) g_alloca(2 * cci * sizeof(cubeinfo));
	let arCf = new Float32Array(2*cci)
		, arCfTemp = new Float32Array(2*cci)
		, aci = newArray(2*cci, initCubeInfo)
		;

    let w, n0, n1;

    pc = ClassifyPosition(anBoard, ciMove.bgv);

	// console.debug('NPlies:', nPlies);

    if (pc > PositionClass.CLASS_OVER && nPlies > 0 && !(pc <= CLASS_PERFECT && !ciMove.nMatchTo)) {
        /* internal node; recurse */

        const anBoardNew =  initBoard();
        const usePrune = ec.fUsePrune && ec.rNoise == 0.0 && ciMove.bgv == VARIATION_STANDARD;

        for (i = 0; i < NUM_OUTPUTS; i++)
            arOutput[i] = 0.0;

        for (i = 0; i < 2 * cci; i++)
            arCf[i] = 0.0;

        /* construct next level cube positions */

        MakeCubePos(aciCubePos, cci, fTop, aci, true);

        /* loop over rolls */

        for (n0 = 1; n0 <= 6; n0++) {
            for (n1 = 1; n1 <= n0; n1++) {
                w = (n0 == n1) ? 1 : 2;

                for (i = 0; i < 25; i++) {
                    anBoardNew[0][i] = anBoard[0][i];
                    anBoardNew[1][i] = anBoard[1][i];
                }

                if (usePrune) {
                    FindBestMoveInEval(nnStates, n0, n1, anBoard, anBoardNew, ciMove, ec);
                } else {

                    FindBestMovePlied(null, n0, n1, anBoardNew, ciMove, ec, 0, defaultFilters);
                }

                SwapSides(anBoardNew);

                SetCubeInfo(ciMoveOpp,
                            ciMove.nCube, ciMove.fCubeOwner,
                            1 - ciMove.fMove, ciMove.nMatchTo,
                            ciMove.anScore, ciMove.fCrawford, ciMove.fJacoby, ciMove.fBeavers, ciMove.bgv);

                /* Evaluate at 0-ply */
                if (EvaluatePositionCubeful3(nnStates, anBoardNew,
                                             ar, arCfTemp, aci, 2 * cci, ciMoveOpp, ec, nPlies - 1, false))
                    return -1;

                /* Sum up cubeless winning chances and cubeful equities */

                for (i = 0; i < NUM_OUTPUTS; i++)
                    arOutput[i] += w * ar[i];
                for (i = 0; i < 2 * cci; i++)
                    arCf[i] += w * arCfTemp[i];

            }

        }

        /* Flip evals */
		const sumW = 36;

        arOutput[OUTPUT_WIN] = 1.0 - arOutput[OUTPUT_WIN] / sumW;

        r = arOutput[OUTPUT_WINGAMMON] / sumW;
        arOutput[OUTPUT_WINGAMMON] = arOutput[OUTPUT_LOSEGAMMON] / sumW;
        arOutput[OUTPUT_LOSEGAMMON] = r;

        r = arOutput[OUTPUT_WINBACKGAMMON] / sumW;
        arOutput[OUTPUT_WINBACKGAMMON] = arOutput[OUTPUT_LOSEBACKGAMMON] / sumW;
        arOutput[OUTPUT_LOSEBACKGAMMON] = r;

        for (i = 0; i < 2 * cci; i++)
            if (ciMove.nMatchTo)
                arCf[i] = 1.0 - arCf[i] / sumW;
            else
                arCf[i] = -arCf[i] / sumW;

        /* invert fMove */
        /* Remember than fMove was inverted in the call to MakeCubePos */

        for (i = 0; i < 2 * cci; i++)
            aci[i].fMove = 1 - aci[i].fMove;

        /* get cubeful equities */

        GetECF3(arCubeful, cci, arCf, aci);

    } else {
        /* at leaf node; use static evaluation */

        if (pc == PositionClass.CLASS_HYPERGAMMON1 || pc == PositionClass.CLASS_HYPERGAMMON2 || pc == PositionClass.CLASS_HYPERGAMMON3) {

            // bearoffcontext *pbc = apbcHyper[pc - PositionClass.CLASS_HYPERGAMMON1];
            // let nUs, nThem, iPos, n;

            // if (!bc)
            //     return -1;

            // nUs = PositionBearoff(anBoard[1], bc.nPoints, bc.nChequers);
            // nThem = PositionBearoff(anBoard[0], bc.nPoints, bc.nChequers);
            // n = Combination(bc.nPoints + bc.nChequers, bc.nPoints);
            // iPos = nUs * n + nThem;

            // if (BearoffHyper(apbcHyper[pc - PositionClass.CLASS_HYPERGAMMON1], iPos, arOutput, arEquity))
            //     return -1;

        } else if (pc > PositionClass.CLASS_OVER && pc <= CLASS_PERFECT /* && ! pciMove->nMatchTo */ ) {

            if (EvaluatePerfectCubeful(anBoard, arEquity, ciMove.bgv)) {
                return -1;
            }

            arOutput[OUTPUT_WIN] = (arEquity[0] + 1.0) / 2.0;
            arOutput[OUTPUT_WINGAMMON] = arOutput[OUTPUT_WINBACKGAMMON] = arOutput[OUTPUT_LOSEGAMMON] =
                arOutput[OUTPUT_LOSEBACKGAMMON] = 0.0;

        } else {

            /* evaluate with neural net */

            if (EvaluatePosition(nnStates, anBoard, arOutput, ciMove, null))
                return -1;

            if (ec.rNoise > 0.0 && pc != PositionClass.CLASS_OVER) {
                for (i = 0; i < NUM_OUTPUTS; i++) {
                    arOutput[i] += Noise(pec, anBoard, i);
                    arOutput[i] = Math.max(arOutput[i], 0.0);
                    arOutput[i] = Math,min(arOutput[i], 1.0);
                }
            }

            if (pc > CLASS_GOOD || ec.rNoise > 0.0)
                /* no sanity check needed for accurate evaluations */
                SanityCheck(anBoard, arOutput);

        }

        /* Calculate cube efficiency */

        rCubeX = EvalEfficiency(anBoard, pc);

        /* Build all possible cube positions */

        MakeCubePos(aciCubePos, cci, fTop, aci, false);

        /* Calculate cubeful equity for each possible cube position */

        for (ici = 0; ici < 2 * cci; ici++)
            if (aci[ici].nCube > 0) {
                /* cube available */

                if (!aci[ici].nMatchTo) {

                    /* money play */

                    switch (pc) {
                    case PositionClass.CLASS_HYPERGAMMON1:
                    case PositionClass.CLASS_HYPERGAMMON2:
                    case PositionClass.CLASS_HYPERGAMMON3:
                        /* exact bearoff equities & contact */

                        arCf[ici] = CFHYPER(arEquity, aci[ici]);
                        break;

                    case PositionClass.CLASS_BEAROFF2:
                    case PositionClass.CLASS_BEAROFF_TS:
                        /* exact bearoff equities */

                        arCf[ici] = CFMONEY(arEquity, aci[ici]);
                        break;

                    case PositionClass.CLASS_OVER:
                    case PositionClass.CLASS_RACE:
                    case PositionClass.CLASS_CRASHED:
                    case PositionClass.CLASS_CONTACT:
                    case PositionClass.CLASS_BEAROFF1:
                    case PositionClass.CLASS_BEAROFF_OS:
                        /* approximate using Janowski's formulae */

                        arCf[ici] = Cl2CfMoney(arOutput, aci[ici], rCubeX);
                        break;

                    }

                } else {

                    let rCl, rCf, rCfMoney;
                    let X = rCubeX;
                    //const ciMoney = initCubeInfo();

                    /* match play */

                    switch (pc) {
                    case PositionClass.CLASS_HYPERGAMMON1:
                    case PositionClass.CLASS_HYPERGAMMON2:
                    case PositionClass.CLASS_HYPERGAMMON3:
                        // /* use exact money equities to guess cube efficiency */

                        // SetCubeInfoMoney(&ciMoney, 1, aci[ici].fCubeOwner, aci[ici].fMove, FALSE, FALSE, aci[ici].bgv);

                        // rCl = Utility(arOutput, &ciMoney);
                        // rCubeX = 1.0;
                        // rCf = Cl2CfMoney(arOutput, &ciMoney, rCubeX);
                        // rCfMoney = CFHYPER(arEquity, &ciMoney);

                        // if (fabsf(rCl - rCf) > 0.0001f)
                        //     rCubeX = (rCfMoney - rCl) / (rCf - rCl);

                        // arCf[ici] = Cl2CfMatch(arOutput, &aci[ici], rCubeX);

                        // rCubeX = X;

						console.error('Not implemented');

                        break;

                    case PositionClass.CLASS_BEAROFF2:
                    case PositionClass.CLASS_BEAROFF_TS:
                        /* use exact money equities to guess cube efficiency */

                        // SetCubeInfoMoney(&ciMoney, 1, aci[ici].fCubeOwner, aci[ici].fMove, FALSE, FALSE, aci[ici].bgv);

                        // rCl = arEquity[0];
                        // rCubeX = 1.0;
                        // rCf = Cl2CfMoney(arOutput, &ciMoney, rCubeX);
                        // rCfMoney = CFMONEY(arEquity, &ciMoney);

                        // if (fabsf(rCl - rCf) > 0.0001)
                        //     rCubeX = (rCfMoney - rCl) / (rCf - rCl);
                        // else
                        //     rCubeX = X;

                        // /* fabs(...) > 0.0001 above is not enough. We still get some
                        //  * nutty values for rCubeX and need more sanity checking */

                        // if (rCubeX < 0.0)
                        //     rCubeX = 0.0;
                        // if (rCubeX > X)
                        //     rCubeX = X;

                        // arCf[ici] = Cl2CfMatch(arOutput, &aci[ici], rCubeX);

                        // rCubeX = X;

						console.error('Not implemented');
                        break;

                    case PositionClass.CLASS_OVER:
                    case PositionClass.CLASS_RACE:
                    case PositionClass.CLASS_CRASHED:
                    case PositionClass.CLASS_CONTACT:
                    case PositionClass.CLASS_BEAROFF1:
                    case PositionClass.CLASS_BEAROFF_OS:
                        /* approximate using Joern's generalisation of 
                         * Janowski's formulae */

                        arCf[ici] = Cl2CfMatch(arOutput, aci[ici], rCubeX);
                        break;

                    }

                }

            }


        /* find optimal of "no double" and "double" */

        GetECF3(arCubeful, cci, arCf, aci);

    }

    return 0;
}


function EvaluatePositionCubeful3(nnStates, anBoard,
	arOutput,
	arCubeful,
	aciCubePos, cci,
	ciMove, ec, nPlies, fTop) {

	var ici, fAll = true, ce = newCacheNode();

	if (!cCache || ec.rNoise != 0.0)
	/* non-deterministic evaluation; never cache */
	{
		return EvaluatePositionCubeful4(nnStates, anBoard, arOutput, arCubeful,
					aciCubePos, cci, ciMove, ec, nPlies, fTop);
	}

	PositionKey(anBoard, ce.key);

	/* check cache for existence for earlier calculation */

	fAll = !fTop;               /* FIXME: fTop should be a part of EvalKey */

	for (ici = 0; ici < cci && fAll; ++ici) {

		if (aciCubePos[ici].nCube < 0) 
			continue;
		

		ce.nEvalContext = EvalKey(ec, nPlies, aciCubePos[ici], true);

		if (CacheLookup(cEval, ce, arOutput, arCubeful[ici]) != CACHEHIT) 
			fAll = false;
		
	}

	/* get equities */

	if (!fAll) {

	/* cache miss */
		if (EvaluatePositionCubeful4(nnStates, anBoard, arOutput, arCubeful,
						aciCubePos, cci, ciMove, ec, nPlies, fTop))
			return -1;

		/* add to cache */

		if (!fTop) {

			for (ici = 0; ici < cci; ++ici) {
				if (aciCubePos[ici].nCube < 0)
					continue;

				// memcpy(ec.ar, arOutput, sizeof(float) * NUM_OUTPUTS);
				ce.ar.set(arOutput.subarray(0, NUM_OUTPUTS));
				ce.ar[NUM_OUTPUTS] = arCubeful[ici];      /* Cubeful equity stored in slot 5 */
				ce.nEvalContext = EvalKey(ec, nPlies, aciCubePos[ici], true);

				CacheAdd(cEval, ce, GetHashKey(cEval.hashMask, ce));

			}
		}
	}

	return 0;

}

function EvaluatePositionFull(nnStates, anBoard, arOutput,
	ci, ec, nPlies, pc) {

	let i, n0, n1, eTemp, w;
	let arVariationOutput = new Float32Array(5);

	if (pc > CLASS_PERFECT && nPlies > 0) {
		/* internal node; recurse */

		let anBoardNew =  initBoard();
		/* int anMove[ 8 ]; */
		let ciOpp = initCubeInfo();
		const usePrune = ec.fUsePrune && ec.rNoise == 0.0 && ci.bgv == VARIATION_STANDARD;

		for (i = 0; i < NUM_OUTPUTS; i++)
			arOutput[i] = 0.0;

		/* loop over rolls */

		for (n0 = 1; n0 <= 6; n0++) {
			for (n1 = 1; n1 <= n0; n1++) {
				w = (n0 == n1) ? 1 : 2;

				for (i = 0; i < 25; i++) {
					anBoardNew[0][i] = anBoard[0][i];
					anBoardNew[1][i] = anBoard[1][i];
				}


				if (usePrune) 
					FindBestMoveInEval(nnStates, n0, n1, anBoard, anBoardNew, ci, ec);
				else 
					FindBestMovePlied(null, n0, n1, anBoardNew, ci, ec, 0, defaultFilters);
				

				SwapSides(anBoardNew);

				SetCubeInfo(ciOpp, ci.nCube, ci.fCubeOwner, 1 - ci.fMove,
						ci.nMatchTo, ci.anScore, ci.fCrawford, ci.fJacoby, ci.fBeavers, ci.bgv);

				/* Evaluate at 0-ply */
				if (EvaluatePositionCache(nnStates, anBoardNew, arVariationOutput,
										ciOpp, pec, nPlies - 1,
										ClassifyPosition(anBoardNew, ciOpp.bgv)))
					return -1;

				for (i = 0; i < NUM_OUTPUTS; i++)
					arOutput[i] += w * arVariationOutput[i];
			}

		}

	/* normalize */
	for (i = 0; i < NUM_OUTPUTS; i++)
		arOutput[i] /= 36;

	/* flop eval */
	arOutput[OUTPUT_WIN] = 1.0 - arOutput[OUTPUT_WIN];

	rTemp = arOutput[OUTPUT_WINGAMMON];
	arOutput[OUTPUT_WINGAMMON] = arOutput[OUTPUT_LOSEGAMMON];
	arOutput[OUTPUT_LOSEGAMMON] = rTemp;

	rTemp = arOutput[OUTPUT_WINBACKGAMMON];
	arOutput[OUTPUT_WINBACKGAMMON] = arOutput[OUTPUT_LOSEBACKGAMMON];
	arOutput[OUTPUT_LOSEBACKGAMMON] = rTemp;

	} else {
	/* at leaf node; use static evaluation */

		if (acef[pc] (anBoard, arOutput, ci.bgv, nnStates))
			return -1;

		if (ec.rNoise > 0.0 && pc != PositionClass.CLASS_OVER) {
			for (i = 0; i < NUM_OUTPUTS; i++) {
				arOutput[i] += Noise(pec, anBoard, i);
				arOutput[i] = Math.max(arOutput[i], 0.0);
				arOutput[i] = Math.min(arOutput[i], 1.0);
			}
		}

		if (pc > CLASS_GOOD || ec.rNoise > 0.0)
			/* no sanity check needed for accurate evaluations */
			SanityCheck(anBoard, arOutput);
	}

	return 0;
}

function EvaluatePositionCache(nnStates, anBoard, arOutput,
	ci, ecx, nPlies, pc) {

	let l, ec = { 
		key: initKey(), 
		nEvalContext: 0, 
		ar: new Float32Array(6)
	};

	/* This should be a part of the code that is called in all
	* time-consuming operations at a relatively steady rate, so is a
	* good choice for a callback function. */
	if (!cCache || ecx.rNoise != 0.0) {      /* non-deterministic noisy evaluations; cannot cache */
		return EvaluatePositionFull(nnStates, anBoard, arOutput, ci, ecx, nPlies, pc);
	}

	PositionKey(anBoard, ec.key);

	ec.nEvalContext = EvalKey(ecx, nPlies, ci, false);
	if ((l = CacheLookup(cEval, ec, arOutput, null)) == CACHEHIT) 
		return 0;

	if (EvaluatePositionFull(nnStates, anBoard, arOutput, ci, ecx, nPlies, pc))
		return -1;

	ec.ar = new Float32Array(arOutput);
	ec.ar[5] = 0;

	CacheAdd(cEval, ec, l);

	return 0;
}


function PerfectCubeful(bc, anBoard, arEquity) {

    let nUs = PositionBearoff(anBoard[1], bc.nPoints, bc.nChequers)
    	, nThem = PositionBearoff(anBoard[0], bc.nPoints, bc.nChequers)
    	, n = Combination(bc.nPoints + bc.nChequers, bc.nPoints)
    	, iPos = nUs * n + nThem;

    return BearoffCubeful(pbc, iPos, arEquity, NULL);

}

function EvaluatePerfectCubeful(anBoard, arEquity, bgv) {

    const pc = ClassifyPosition(anBoard, bgv);

    // g_assert(pc <= CLASS_PERFECT);

    switch (pc) {
    case PositionClass.CLASS_BEAROFF2:
        return PerfectCubeful(pbc2, anBoard, arEquity);
    case PositionClass.CLASS_BEAROFF_TS:
        return PerfectCubeful(pbcTS, anBoard, arEquity);
    default:
        // g_assert_not_reached();
    }

    return -1;

}

function Cl2CfMoney(arOutput, ci, rCubeX) {
    const epsilon = 0.0000001
    	, omepsilon = 0.9999999;

    let rW, rL;
    let rEqDead, rEqLive;

    /* money game */

    /* Transform cubeless 0-ply equity to cubeful 0-ply equity using
     * Rick Janowski's formulas [insert ref here]. */

    /* First calculate average win and loss W and L: */

    if (arOutput[OUTPUT_WIN] > epsilon)
        rW = 1.0 + (arOutput[OUTPUT_WINGAMMON] + arOutput[OUTPUT_WINBACKGAMMON]) / arOutput[OUTPUT_WIN];
    else {
        /* basically a dead cube */
        return Utility(arOutput, ci);
    }

    if (arOutput[OUTPUT_WIN] < omepsilon)
        rL = 1.0 + (arOutput[OUTPUT_LOSEGAMMON] + arOutput[OUTPUT_LOSEBACKGAMMON]) / (1.0 - arOutput[OUTPUT_WIN]);
    else {
        /* basically a dead cube */
        return Utility(arOutput, ci);
    }


    rEqDead = Utility(arOutput, ci);
    rEqLive = MoneyLive(rW, rL, arOutput[OUTPUT_WIN], ci);

    return rEqDead * (1.0 - rCubeX) + rEqLive * rCubeX;

}

function Cl2CfMatchCentered(arOutput, ci, rCubeX) {

    /* normalized score */

    let rG0, rBG0, rG1, rBG1;
    let arCP = new Float32Array(2);

    let rMWCDead, rMWCLive, rMWCWin, rMWCLose;
    let rMWCOppCash, rMWCCash, rOppTG, rTG;
    let aarMETResult = [new Float32Array(MetIndeces.DTLBP1 + 1), new Float32Array(MetIndeces.DTLBP1 + 1)];

    /* Centered cube */

    /* Calculate normal, gammon, and backgammon ratios */

    if (arOutput[OUTPUT_WIN] > 0.0) {
        rG0 = (arOutput[OUTPUT_WINGAMMON] - arOutput[OUTPUT_WINBACKGAMMON]) / arOutput[OUTPUT_WIN];
        rBG0 = arOutput[OUTPUT_WINBACKGAMMON] / arOutput[OUTPUT_WIN];
    } else {
        rG0 = 0.0;
        rBG0 = 0.0;
    }

    if (arOutput[OUTPUT_WIN] < 1.0) {
        rG1 = (arOutput[OUTPUT_LOSEGAMMON] - arOutput[OUTPUT_LOSEBACKGAMMON]) / (1.0 - arOutput[OUTPUT_WIN]);
        rBG1 = arOutput[OUTPUT_LOSEBACKGAMMON] / (1.0 - arOutput[OUTPUT_WIN]);
    } else {
        rG1 = 0.0;
        rBG1 = 0.0;
    }

    /* MWC(dead cube) = cubeless equity */

    rMWCDead = eq2mwc(Utility(arOutput, ci), ci);

    /* Get live cube cash points */

    GetPoints(arOutput, ci, arCP);

    getMEMultiple(ci.anScore[0], ci.anScore[1], ci.nMatchTo,
                  ci.nCube, -1, -1, ci.fCrawford, aafMET, aafMETPostCrawford, aarMETResult[0], aarMETResult[1]);

    rMWCCash = aarMETResult[ci.fMove][MetIndeces.NDW];

    rMWCOppCash = aarMETResult[ci.fMove][MetIndeces.NDL];

    rOppTG = 1.0 - arCP[1 - ci.fMove];
    rTG = arCP[ci.fMove];

    if (arOutput[OUTPUT_WIN] <= rOppTG) {

        /* Opp too good to double */

        rMWCLose = (1.0 - rG1 - rBG1) * aarMETResult[ci.fMove][MetIndeces.NDL]
            + rG1 * aarMETResult[ci.fMove][MetIndeces.NDLG]
            + rBG1 * aarMETResult[ci.fMove][MetIndeces.NDLB];

        if (rOppTG > 0.0)
            /* avoid division by zero */
            rMWCLive = rMWCLose + (rMWCOppCash - rMWCLose) * arOutput[OUTPUT_WIN] / rOppTG;
        else
            rMWCLive = rMWCLose;

        /* (1-x) MWC(dead) + x MWC(live) */

        return rMWCDead * (1.0 - rCubeX) + rMWCLive * rCubeX;

    } else if (arOutput[OUTPUT_WIN] < rTG) {

        /* In doubling window */

        rMWCLive = rMWCOppCash + (rMWCCash - rMWCOppCash) * (arOutput[OUTPUT_WIN] - rOppTG) / (rTG - rOppTG);
        return rMWCDead * (1.0 - rCubeX) + rMWCLive * rCubeX;

    } else {

        /* I'm too good to double */

        /* MWC(live cube) linear interpolation between the
         * points:
         * 
         * p = TG, MWC = I win 1 point
         * p = 1, MWC = I win (normal, gammon, or backgammon)
         * 
         */

        rMWCWin = (1.0 - rG0 - rBG0) * aarMETResult[ci.fMove][MetIndeces.NDW]
            + rG0 * aarMETResult[ci.fMove][MetIndeces.NDWG]
            + rBG0 * aarMETResult[ci.fMove][MetIndeces.NDWB];

        if (rTG < 1.0)
            rMWCLive = rMWCCash + (rMWCWin - rMWCCash) * (arOutput[OUTPUT_WIN] - rTG) / (1.0 - rTG);
        else
            rMWCLive = rMWCWin;

        /* (1-x) MWC(dead) + x MWC(live) */

        return rMWCDead * (1.0 - rCubeX) + rMWCLive * rCubeX;

    }

}

function Cl2CfMatchOwned(arOutput, ci, rCubeX) {

    /* normalized score */
	let rG0, rBG0, rG1, rBG1;
    let arCP = new Float32Array(2);

    let rMWCDead, rMWCLive, rMWCWin, rMWCLose;
    let rMWCCash, rTG;
    let aarMETResult = [new Float32Array(MetIndeces.DTLBP1 + 1), new Float32Array(MetIndeces.DTLBP1 + 1)];

    /* I own cube */

    /* Calculate normal, gammon, and backgammon ratios */

    if (arOutput[OUTPUT_WIN] > 0.0) {
        rG0 = (arOutput[OUTPUT_WINGAMMON] - arOutput[OUTPUT_WINBACKGAMMON]) / arOutput[OUTPUT_WIN];
        rBG0 = arOutput[OUTPUT_WINBACKGAMMON] / arOutput[OUTPUT_WIN];
    } else {
        rG0 = 0.0;
        rBG0 = 0.0;
    }

    if (arOutput[OUTPUT_WIN] < 1.0) {
        rG1 = (arOutput[OUTPUT_LOSEGAMMON] - arOutput[OUTPUT_LOSEBACKGAMMON]) / (1.0 - arOutput[OUTPUT_WIN]);
        rBG1 = arOutput[OUTPUT_LOSEBACKGAMMON] / (1.0 - arOutput[OUTPUT_WIN]);
    } else {
        rG1 = 0.0;
        rBG1 = 0.0;
    }

    /* MWC(dead cube) = cubeless equity */

    rMWCDead = eq2mwc(Utility(arOutput, ci), ci);

    /* Get live cube cash points */

    GetPoints(arOutput, ci, arCP);

    getMEMultiple(ci.anScore[0], ci.anScore[1], ci.nMatchTo,
                  ci.nCube, -1, -1, ci.fCrawford, aafMET, aafMETPostCrawford, aarMETResult[0], aarMETResult[1]);

    rMWCCash = aarMETResult[ci.fMove][MetIndeces.NDW];

    rTG = arCP[ci.fMove];

    if (arOutput[OUTPUT_WIN] <= rTG) {

        /* MWC(live cube) linear interpolation between the
         * points:
         * 
         * p = 0, MWC = I lose (normal, gammon, or backgammon)
         * p = TG, MWC = I win 1 point
         * 
         */

        rMWCLose = (1.0 - rG1 - rBG1) * aarMETResult[ci.fMove][MetIndeces.NDL]
            + rG1 * aarMETResult[ci.fMove][MetIndeces.NDLG]
            + rBG1 * aarMETResult[ci.fMove][MetIndeces.NDLB];

        if (rTG > 0.0)
            rMWCLive = rMWCLose + (rMWCCash - rMWCLose) * arOutput[OUTPUT_WIN] / rTG;
        else
            rMWCLive = rMWCLose;

        /* (1-x) MWC(dead) + x MWC(live) */

        return rMWCDead * (1.0 - rCubeX) + rMWCLive * rCubeX;

    } else {

        /* we are too good to double */

        /* MWC(live cube) linear interpolation between the
         * points:
         * 
         * p = TG, MWC = I win 1 point
         * p = 1, MWC = I win (normal, gammon, or backgammon)
         * 
         */

        rMWCWin = (1.0 - rG0 - rBG0) * aarMETResult[ci.fMove][MetIndeces.NDW]
            + rG0 * aarMETResult[ci.fMove][MetIndeces.NDWG]
            + rBG0 * aarMETResult[ci.fMove][MetIndeces.NDWB];

        if (rTG < 1.0)
            rMWCLive = rMWCCash + (rMWCWin - rMWCCash) * (arOutput[OUTPUT_WIN] - rTG) / (1.0 - rTG);
        else
            rMWCLive = rMWCWin;

        /* (1-x) MWC(dead) + x MWC(live) */

        return rMWCDead * (1.0 - rCubeX) + rMWCLive * rCubeX;

    }

}

function Cl2CfMatchUnavailable(arOutput, ci, rCubeX) {

    /* normalized score */

	let rG0, rBG0, rG1, rBG1;
    let arCP = new Float32Array(2);

    let rMWCDead, rMWCLive, rMWCWin, rMWCLose;
    let rMWCOppCash, rOppTG;
    let aarMETResult = [new Float32Array(MetIndeces.DTLBP1 + 1), new Float32Array(MetIndeces.DTLBP1 + 1)];


    /* I own cube */

    /* Calculate normal, gammon, and backgammon ratios */

    if (arOutput[OUTPUT_WIN] > 0.0) {
        rG0 = (arOutput[OUTPUT_WINGAMMON] - arOutput[OUTPUT_WINBACKGAMMON]) / arOutput[OUTPUT_WIN];
        rBG0 = arOutput[OUTPUT_WINBACKGAMMON] / arOutput[OUTPUT_WIN];
    } else {
        rG0 = 0.0;
        rBG0 = 0.0;
    }

    if (arOutput[OUTPUT_WIN] < 1.0) {
        rG1 = (arOutput[OUTPUT_LOSEGAMMON] - arOutput[OUTPUT_LOSEBACKGAMMON]) / (1.0 - arOutput[OUTPUT_WIN]);
        rBG1 = arOutput[OUTPUT_LOSEBACKGAMMON] / (1.0 - arOutput[OUTPUT_WIN]);
    } else {
        rG1 = 0.0;
        rBG1 = 0.0;
    }

    /* MWC(dead cube) = cubeless equity */

    rMWCDead = eq2mwc(Utility(arOutput, ci), ci);

    /* Get live cube cash points */

    GetPoints(arOutput, ci, arCP);

    getMEMultiple(ci.anScore[0], ci.anScore[1], ci.nMatchTo,
                  ci.nCube, -1, -1, ci.fCrawford, aafMET, aafMETPostCrawford, aarMETResult[0], aarMETResult[1]);

    rMWCOppCash = aarMETResult[ci.fMove][MetIndeces.NDL];

    rOppTG = 1.0 - arCP[1 - ci.fMove];

    if (arOutput[OUTPUT_WIN] <= rOppTG) {

        /* Opponent is too good to double.
         * 
         * MWC(live cube) linear interpolation between the
         * points:
         * 
         * p = 0, MWC = opp win normal, gammon, backgammon
         * p = OppTG, MWC = opp cashes
         * 
         */

        rMWCLose = (1.0 - rG1 - rBG1) * aarMETResult[ci.fMove][MetIndeces.NDL]
            + rG1 * aarMETResult[ci.fMove][MetIndeces.NDLG]
            + rBG1 * aarMETResult[ci.fMove][MetIndeces.NDLB];

        if (rOppTG > 0.0)
            /* avoid division by zero */
            rMWCLive = rMWCLose + (rMWCOppCash - rMWCLose) * arOutput[OUTPUT_WIN] / rOppTG;
        else
            rMWCLive = rMWCLose;

        /* (1-x) MWC(dead) + x MWC(live) */

        return rMWCDead * (1.0 - rCubeX) + rMWCLive * rCubeX;

    } else {

        /* MWC(live cube) linear interpolation between the
         * points:
         * 
         * p = OppTG, MWC = opponent cashes
         * p = 1, MWC = I win (normal, gammon, or backgammon)
         * 
         */

        rMWCWin = (1.0 - rG0 - rBG0) * aarMETResult[ci.fMove][MetIndeces.NDW]
            + rG0 * aarMETResult[ci.fMove][MetIndeces.NDWG]
            + rBG0 * aarMETResult[ci.fMove][MetIndeces.NDWB];

        rMWCLive = rMWCOppCash + (rMWCWin - rMWCOppCash) * (arOutput[OUTPUT_WIN] - rOppTG) / (1.0 - rOppTG);

        /* (1-x) MWC(dead) + x MWC(live) */

        return rMWCDead * (1.0 - rCubeX) + rMWCLive * rCubeX;

    }

}

function Cl2CfMatch(arOutput, ci, rCubeX)
{
    /* Check if this requires a cubeful evaluation */

    if (!fDoCubeful(ci)) {

        /* cubeless eval */

        return eq2mwc(Utility(arOutput, ci), ci);

    } /* fDoCubeful */
    else {

        /* cubeful eval */

        if (ci.fCubeOwner == -1)
            return Cl2CfMatchCentered(arOutput, ci, rCubeX);
        else if (ci.fCubeOwner == ci.fMove)
            return Cl2CfMatchOwned(arOutput, ci, rCubeX);
        else
            return Cl2CfMatchUnavailable(arOutput, ci, rCubeX);

    }

}

function EvalEfficiency(anBoard, pc) {
    /* Since it's somewhat costly to call CalcInputs, the 
     * inputs should preferably be cached to save time. */

    switch (pc) {
    case PositionClass.CLASS_OVER:
        return 0.0;            /* dead cube */

    case PositionClass.CLASS_HYPERGAMMON1:
    case PositionClass.CLASS_HYPERGAMMON2:
    case PositionClass.CLASS_HYPERGAMMON3:

        /* FIXME */

        return 0.60;

    case PositionClass.CLASS_BEAROFF1:
    case PositionClass.CLASS_BEAROFF_OS:
        /* FIXME: calculate based on #rolls to get off.
         * For example, 15 rolls probably have cube eff. of
         * 0.7, and 1.25 rolls have cube eff. of 1.0.
         * 
         * It's not so important to have cube eff. correct here as an
         * n-ply evaluation will take care of last-roll and 2nd-last-roll
         * situations. */

        return rOSCubeX;

    case PositionClass.CLASS_RACE:
        {
            const anPips = new Uint32Array(2).fill(0);

            PipCount(anBoard, anPips);

            let rEff = anPips[1] * rRaceFactorX + rRaceCoefficientX;
            if (rEff > rRaceMax)
                return rRaceMax;
            else {
                if (rEff < rRaceMin)
                    return rRaceMin;
                else
                    return rEff;
            }
        }

    case PositionClass.CLASS_CONTACT:

        /* FIXME: should CLASS_CRASHED be handled differently? */

        /* FIXME: use Oystein's values published in rec.games.backgammon,
         * or work some other semiempirical values */

        /* FIXME: very important: use opponents inputs as well */

        return rContactX;

    case PositionClass.CLASS_CRASHED:

	return rCrashedX;

    case PositionClass.CLASS_BEAROFF2:
    case PositionClass.CLASS_BEAROFF_TS:

        return rTSCubeX;        /* for match play only */

    default:
        // g_assert_not_reached();

    }
    return 0;

}

function InvertEvaluation(ar) {

    let r;

    ar[OUTPUT_WIN] = 1.0 - ar[OUTPUT_WIN];

    r = ar[OUTPUT_WINGAMMON];
    ar[OUTPUT_WINGAMMON] = ar[OUTPUT_LOSEGAMMON];
    ar[OUTPUT_LOSEGAMMON] = r;

    r = ar[OUTPUT_WINBACKGAMMON];
    ar[OUTPUT_WINBACKGAMMON] = ar[OUTPUT_LOSEBACKGAMMON];
    ar[OUTPUT_LOSEBACKGAMMON] = r;
}

function InvertEvaluationR(ar, ci)
{
    /* invert win, gammon etc. */

    InvertEvaluation(ar);

    /* invert equities */

    ar[OUTPUT_EQUITY] = -ar[OUTPUT_EQUITY];

    if (ci.nMatchTo)
        ar[OUTPUT_CUBEFUL_EQUITY] = 1.0 - ar[OUTPUT_CUBEFUL_EQUITY];
    else
        ar[OUTPUT_CUBEFUL_EQUITY] = -ar[OUTPUT_CUBEFUL_EQUITY];
}

function Utility(ar, ci) {

    if (!ci.nMatchTo) {

        /* equity calculation for money game */

        /* For money game the gammon price is the same for both
         * players, so there is no need to use pci->fMove. */

        return ar[OUTPUT_WIN] * 2.0 - 1.0 + (ar[OUTPUT_WINGAMMON] - ar[OUTPUT_LOSEGAMMON]) * ci.arGammonPrice[0] + (ar[OUTPUT_WINBACKGAMMON] - ar[OUTPUT_LOSEBACKGAMMON]) * ci.arGammonPrice[1];

	}

	/* equity calculation for match play */

	return ar[OUTPUT_WIN] * 2.0 - 1.0 + ar[OUTPUT_WINGAMMON] * ci.arGammonPrice[ci.fMove]
		- ar[OUTPUT_LOSEGAMMON] * ci.arGammonPrice[1 - ci.fMove]
		+ ar[OUTPUT_WINBACKGAMMON] * ci.arGammonPrice[2 + ci.fMove]
		- ar[OUTPUT_LOSEBACKGAMMON] * ci.arGammonPrice[2 + 1 - ci.fMove];
}

/*
 * UtilityME is identical to Utility for match play.
 * For money play it returns the money equity instead of the 
 * correct cubeless equity.
 */

function UtilityME(ar, ci) {

    if (!ci.nMatchTo)

        /* calculate money equity */

        return ar[OUTPUT_WIN] * 2.0 - 1.0 + (ar[OUTPUT_WINGAMMON] - ar[OUTPUT_LOSEGAMMON]) + (ar[OUTPUT_WINBACKGAMMON] - ar[OUTPUT_LOSEBACKGAMMON]);

	return Utility(ar, ci);
}

function getME(nScore0, nScore1, nMatchTo,
	fPlayer,
	nPoints, fWhoWins,
	fCrawford, aafMET, aafMETPostCrawford) {

	var n0 = nMatchTo - (nScore0 + (!fWhoWins) * nPoints) - 1;
	var n1 = nMatchTo - (nScore1 + fWhoWins * nPoints) - 1;

	/* check if any player has won the match */

	if (n0 < 0)
	  /* player 0 has won the game */
	  return (fPlayer) ? 0.0 : 1.0;
	
	if (n1 < 0)
	  /* player 1 has won the game */
	  return (fPlayer) ? 1.0 : 0.0;

	/* the match is not finished */

	if (fCrawford || (nMatchTo - nScore0 == 1) || (nMatchTo - nScore1 == 1)) {

	  /* the next game will be post-Crawford */

	  if (!n0)
		  /* player 0 is leading match */
		  /* FIXME: use pc-MET for player 0 */
		  return (fPlayer) ? aafMETPostCrawford[1][n1] : 1.0 - aafMETPostCrawford[1][n1];
	  
		  /* player 1 is leading the match */
		  return (fPlayer) ? 1.0 - aafMETPostCrawford[0][n0] : aafMETPostCrawford[0][n0];

  } else
	  /* non-post-Crawford games */
	  return (fPlayer) ? 1.0 - aafMET[n0][n1] : aafMET[n0][n1];

}

function getMEMultiple(nScore0, nScore1, nMatchTo,
              nCube, nCubePrime0, nCubePrime1,
              fCrawford, aafMET,
              aafMETPostCrawford, player0=new Float32Array(30), player1=new Float32Array(30))
{

    let scores = [
		new Int32Array(MetIndeces.DTLBP1 + 1), 
		new Int32Array(MetIndeces.DTLBP1 + 1)
	]  /* the resulting match scores */
    	, i, j, max_res, s0, s1
    	, score0, score1
     	, mult = new Int32Array([ 1, 2, 3, 4, 6 ])
    	, p0, p1, f
    	, away0, away1
    	, fCrawf = fCrawford;

    /* figure out how many results we'll be returning */
    max_res = (nCubePrime0 < 0) ? MetIndeces.DTLB + 1 : (nCubePrime1 < 0) ? MetIndeces.DTLBP0 + 1 : MetIndeces.DTLBP1 + 1;

    /* set up a table of resulting match scores for all 
     * the results we're calculating */
    score0 = scores[0];
    score1 = scores[1];
    away0 = nMatchTo - nScore0 - 1;
    away1 = nMatchTo - nScore1 - 1;
    fCrawf |= (nMatchTo - nScore0 == 1) || (nMatchTo - nScore1 == 1);

    /* player 0 wins normal, doubled, gammon, backgammon */
    for (i = 0, j = 0; i < MetIndeces.NDL; ++i, ++j) {
        // *score0++ = away0 - mult[i] * nCube;
        // *score1++ = away1;
		score0[j] = away0 - mult[i] * nCube;
		score1[j] = away1;
    }
    /* player 1 wins normal, doubled, etc. */
    for (i = 0; i < MetIndeces.NDL; ++i, ++j) {
        score0[j] = away0;
        score1[j] = away1 - mult[i] * nCube;
    }
    if (max_res > MetIndeces.DPP0) {
        /* same using the second cube value */
        for (i = 0; i < MetIndeces.NDL; ++i, ++j) {
            score0[j] = away0 - mult[i] * nCubePrime0;
            score1[j] = away1;
        }
        for (i = 0; i < MetIndeces.NDL; ++i, ++j) {
            score0[j] = away0;
            score1[j] = away1 - mult[i] * nCubePrime0;
        }
        if (max_res > MetIndeces.DPP1) {
            /* same using the third cube value */
            for (i = 0; i < MetIndeces.NDL; ++i, ++j) {
                score0[j] = away0 - mult[i] * nCubePrime1;
                score1[j] = away1;
            }
            for (i = 0; i < MetIndeces.NDL; ++i, ++j) {
                score0[j] = away0;
                score1[j] = away1 - mult[i] * nCubePrime1;
            }
        }
    }

    // score0 = scores[0];
    // score1 = scores[1];
    // p0 = player0;
    // p1 = player1;

    /* now go through the resulting scores, looking up the equities */
    for (i = 0, p0 = 0, p1 = 0; i < max_res; ++i) {
        s0 = score0[i];
        s1 = score1[i];

        if (s0 < 0) {
            /* player 0 wins */
            // *p0++ = 1.0f;
            // *p1++ = 0.0f;

			player0[p0++] = 1.0;
			player1[p1++] = 0.0;


        } else if (s1 < 0) {
			player0[p0++] = 0.0;
			player1[p1++] = 1.0;
        } else if (fCrawf) {
            if (s0 == 0) {      /* player 0 is leading */
				player0[p0++] = 1.0 - aafMETPostCrawford[1][s1];
                player1[p1++] = aafMETPostCrawford[1][s1];
            } else {
                player0[p0++] = aafMETPostCrawford[0][s0];
                player1[p1++] = 1.0 - aafMETPostCrawford[0][s0];
            }
        } else {                /* non-post-Crawford */
			player0[p0++] = aafMET[s0][s1];
            player1[p1++] = 1.0 - aafMET[s0][s1];
        }
    }

    /* results for player 0 are done, results for player 1 have the
     *  losses in cols 0-4 and 8-12, but we want them to be in the same
     *  order as results0 - e.g wins in cols 0-4, and 8-12
     */
    // p0 = player1;
    // p1 = player1 + MetIndeces.NDL;
    for (i = 0, p0 = 0, p1 = MetIndeces.NDL; i < MetIndeces.NDL; ++i) {
        f = player1[p0];
        player1[p0++] = player1[p1];
        player1[p1++] = f;
    }

    if (max_res > MetIndeces.DTLBP0) {
        p0 += MetIndeces.NDL;
        p1 += MetIndeces.NDL;
        for (i = 0; i < MetIndeces.NDL; ++i) {
			f = player1[p0];
			player1[p0++] = player1[p1];
			player1[p1++] = f;
        }
    }

    if (max_res > MetIndeces.DTLBP1) {
        p0 += MetIndeces.NDL;
        p1 += MetIndeces.NDL;
        for (i = 0; i < MetIndeces.NDL; ++i) {
			f = player1[p0];
			player1[p0++] = player1[p1];
			player1[p1++] = f;
        }
    }

}

function mwc2eq(rMwc, ci) {

    /* mwc if I win/lose */

    var rMwcWin, rMwcLose;

    rMwcWin = getME(ci.anScore[0], ci.anScore[1], ci.nMatchTo,
                    ci.fMove, ci.nCube, ci.fMove, ci.fCrawford, aafMET, aafMETPostCrawford);

    rMwcLose = getME(ci.anScore[0], ci.anScore[1], ci.nMatchTo,
                     ci.fMove, ci.nCube, 1 - ci.fMove, ci.fCrawford, aafMET, aafMETPostCrawford);

    /* 
     * make linear inter- or extrapolation:
     * equity       mwc
     *  -1          rMwcLose
     *  +1          rMwcWin
     *
     * Interpolation formula:
     *
     *       2 * rMwc - ( rMwcWin + rMwcLose )
     * rEq = ---------------------------------
     *            rMwcWin - rMwcLose
     *
     * FIXME: numerical problems?
     * If you are trailing 30-away, 1-away the difference between
     * 29-away, 1-away and 30-away, 0-away is not very large, and it may
     * give numerical problems.
     *
     */

    return (2.0 * rMwc - (rMwcWin + rMwcLose)) / (rMwcWin - rMwcLose);

}

function eq2mwc(rEq, ci) {

    /* mwc if I win/lose */

    let rMwcWin, rMwcLose;

    rMwcWin = getME(ci.anScore[0], ci.anScore[1], ci.nMatchTo,
                    ci.fMove, ci.nCube, ci.fMove, ci.fCrawford, aafMET, aafMETPostCrawford);

    rMwcLose = getME(ci.anScore[0], ci.anScore[1], ci.nMatchTo,
                     ci.fMove, ci.nCube, 1 - ci.fMove, ci.fCrawford, aafMET, aafMETPostCrawford);

    /*
     * Linear inter- or extrapolation.
     * Solve the formula in the routine above (mwc2eq):
     *
     *        rEq * ( rMwcWin - rMwcLose ) + ( rMwcWin + rMwcLose )
     * rMwc = -----------------------------------------------------
     *                                   2
     */

    return 0.5 * (rEq * (rMwcWin - rMwcLose) + (rMwcWin + rMwcLose));

}

function ScoreMoves(ml, ci, ec, nPlies) {
	let i, r = 0;
    let nnStates = gNNState;

    ml.rBestScore = -99999.9;

    if (nPlies == 0) {
        /* start incremental evaluations */
        nnStates[0].state = nnStates[1].state = nnStates[2].state = NNStateType.NNSTATE_INCREMENTAL;
    }


    for (i = 0; i < ml.cMoves; i++) {
        if (ScoreMove(nnStates, ml.amMoves[i], ci, ec, nPlies) < 0) {
            r = -1;
            break;
        }

        if ((ml.amMoves[i].rScore > ml.rBestScore) || ((ml.amMoves[i].rScore == ml.rBestScore)
                                                           && (ml.amMoves[i].rScore2 >
                                                               ml.amMoves[ml.iMoveBest].rScore2))) {
            ml.iMoveBest = i;
            ml.rBestScore = ml.amMoves[i].rScore;
        }

		// console.debug('Move scored:', i);
    }

    if (nPlies == 0) {
        /* reset to none */

        nnStates[0].state = nnStates[1].state = nnStates[2].state = NNStateType.NNSTATE_NONE;
    }

	// console.groupCollapsed('score moves', ml.cMoves);
	// for (i = 0; i < ml.cMoves; ++i) {
	// 	const m = ml.amMoves[i];
	// 	console.debug('\t', Array.from(m.anMove));
	// 	console.debug('\t', m.rScore, m.rScore2);
	// }
	// console.groupEnd();

    return r;
}

function ScoreMovesPruned(ml, ci, ec, bmovesi, prune_moves) {
    let i, j
    	, r = 0                  /* return value */
    	, nnStates = gNNState;

    ml.rBestScore = -99999.9;

    /* start incremental evaluations */
    nnStates[0].state = nnStates[1].state = nnStates[2].state = NNSTATE_INCREMENTAL;

    for (j = 0; j < prune_moves; j++) {

        i = bmovesi[j];

        if (ScoreMove(nnStates, ml.amMoves[i], ci, ec, 0) < 0) {
            r = -1;
            break;
        }

        if ((ml.amMoves[i].rScore > ml.rBestScore) || ((ml.amMoves[i].rScore == ml.rBestScore)
                                                           && (ml.amMoves[i].rScore2 >
                                                               ml.amMoves[ml.iMoveBest].rScore2))) {
            ml.iMoveBest = i;
            ml.rBestScore = ml.amMoves[i].rScore;
        }
    }

    nnStates[0].state = nnStates[1].state = nnStates[2].state = NNSTATE_NONE;

    return r;
}

function CompareMoves(m0, m1) {

    /*high score first */
    return (m1.rScore > m0.rScore || (m1.rScore == m0.rScore && m1.rScore2 > m0.rScore2)) ? 1 : -1;
}

function GenerateMoves(ml, anBoard, n0, n1, fPartial) {

    const anRoll = new Int32Array(4), anMoves = new Int32Array(8);
    anRoll[0] = n0;
    anRoll[1] = n1;

    anRoll[2] = anRoll[3] = ((n0 == n1) ? n0 : 0);

    ml.cMoves = ml.cMaxMoves = ml.cMaxPips = ml.iMoveBest = 0;
    ml.amMoves = gMoves;

    GenerateMovesSub(ml, anRoll, 0, 23, 0, anBoard, anMoves, fPartial);

    if (anRoll[0] != anRoll[1]) {
		anRoll[0] = n1;
		anRoll[1] = n0;

        GenerateMovesSub(ml, anRoll, 0, 23, 0, anBoard, anMoves, fPartial);
    }

	ml.amMoves = ml.amMoves.slice(0, ml.cMoves).map(i => Object.clone(i));

    return ml.cMoves;
}

function LegalMove(anBoard, iSrc, nPips) {

    let nBack;
    const iDest = iSrc - nPips;

    if (iDest >= 0) {           /* Here we can do the Chris rule check */
        return (anBoard[0][23 - iDest] < 2);
    }
    /* otherwise, attempting to bear off */

    for (nBack = 24; nBack > 0; nBack--)
        if (anBoard[1][nBack] > 0)
            break;

    return (nBack <= 5 && (iSrc == nBack || iDest == -1));
}

function GenerateMovesSub(ml, anRoll, nMoveDepth, iPip, cPip, anBoard, anMoves, fPartial) {
	let i, fUsed = false;

	if (nMoveDepth > 3 || !anRoll[nMoveDepth])
        return true;

	let anBoardNew =  initBoard();

	if (anBoard[1][24]) {       /* on bar */
		if (anBoard[0][anRoll[nMoveDepth] - 1] >= 2)
			return true;

		anMoves[nMoveDepth * 2] = 24;
		anMoves[nMoveDepth * 2 + 1] = 24 - anRoll[nMoveDepth];

		for (i = 0; i < 25; i++) {
			anBoardNew[0][i] = anBoard[0][i];
			anBoardNew[1][i] = anBoard[1][i];
		}

		ApplySubMove(anBoardNew, 24, anRoll[nMoveDepth], true);

		if (GenerateMovesSub(ml, anRoll, nMoveDepth + 1, 23, cPip +
			anRoll[nMoveDepth], anBoardNew, anMoves, fPartial)) {

			SaveMoves(ml, nMoveDepth + 1, cPip + anRoll[nMoveDepth], anMoves, anBoardNew, fPartial);

		}

		return fPartial;
	}
	else {
		for (i = iPip; i >= 0; i--)
            if (anBoard[1][i] && LegalMove(anBoard, i, anRoll[nMoveDepth])) {
                anMoves[nMoveDepth * 2] = i;
                anMoves[nMoveDepth * 2 + 1] = i - anRoll[nMoveDepth];

				anBoardNew = cloneBoard(anBoard);
                // memcpy(anBoardNew, anBoard, sizeof(anBoardNew));

                ApplySubMove(anBoardNew, i, anRoll[nMoveDepth], true);

                if (GenerateMovesSub(ml, anRoll, nMoveDepth + 1,
                                     anRoll[0] == anRoll[1] ? i : 23,
                                     cPip + anRoll[nMoveDepth], anBoardNew, anMoves, fPartial))
                    SaveMoves(ml, nMoveDepth + 1, cPip +
                              anRoll[nMoveDepth], anMoves, anBoardNew, fPartial);

                fUsed = 1;
            }
	}

	return !fUsed || fPartial;
}

function ApplySubMove(anBoard, iSrc, nRoll, fCheckLegal) {

    const iDest = iSrc - nRoll;

    if (fCheckLegal && (nRoll < 1 || nRoll > 6)) {
        /* Invalid dice roll */
        // errno = EINVAL;
        return -1;
    }

    if (iSrc < 0 || iSrc > 24 || iDest > 24 || anBoard[1][iSrc] < 1) {
        /* Invalid point number, or source point is empty */
        // errno = EINVAL;
        return -1;
    }

    anBoard[1][iSrc]--;

    if (iDest < 0)
        return 0;

    if (anBoard[0][23 - iDest]) {
        if (anBoard[0][23 - iDest] > 1) {
            /* Trying to move to a point already made by the opponent */
            // errno = EINVAL;
            return -1;
        }
        anBoard[1][iDest] = 1;
        anBoard[0][23 - iDest] = 0;
        anBoard[0][24]++;
    } else
        anBoard[1][iDest]++;

    return 0;
}

function SaveMoves(ml, cMoves, cPip, anMoves, anBoard, fPartial)
{
    let i, j;

    let m =  {
		anMove: new Uint8Array(8).fill(0),
		key: initKey(),
		cMoves: 0, cPips: 0,
   
		/* scores for this move */
		rScore: 0, rScore2: 0,
		/* evaluation for this move */
		arEvalMove: [],
		arEvalStdDev: []
	};

	const key = initKey();

    if (fPartial) {
        /* Save all moves, even incomplete ones */
        if (cMoves > ml.cMaxMoves)
            ml.cMaxMoves = cMoves;

        if (cPip > ml.cMaxPips)
            ml.cMaxPips = cPip;
    } else {
        /* Save only legal moves: if the current move moves plays less
         * chequers or pips than those already found, it is illegal; if
         * it plays more, the old moves are illegal. */
        if (cMoves < ml.cMaxMoves || cPip < ml.cMaxPips)
            return;

        if (cMoves > ml.cMaxMoves || cPip > ml.cMaxPips)
            ml.cMoves = 0;

        ml.cMaxMoves = cMoves;
        ml.cMaxPips = cPip;
    }

    m = ml.amMoves[ml.cMoves];

    PositionKey(anBoard, key);

    for (i = 0; i < ml.cMoves; i++) {
        const m = ml.amMoves[i];

        if (EqualKeys(key, m.key)) {
            if (cMoves > m.cMoves || cPip > m.cPips) {
                for (j = 0; j < cMoves * 2; j++)
                    m.anMove[j] = anMoves[j] > -1 ? anMoves[j] : -1;

                if (cMoves < 4)
                    m.anMove[cMoves * 2] = -1;

                m.cMoves = cMoves;
                m.cPips = cPip;
            }

            return;
        }
    }

    for (i = 0; i < cMoves * 2; i++)
        m.anMove[i] = anMoves[i] > -1 ? anMoves[i] : -1;

    if (cMoves < 4)
        m.anMove[cMoves * 2] = -1;

    CopyKey(key, m.key);

    m.cMoves = cMoves;
    m.cPips = cPip;
    m.cmark = CMark.CMARK_NONE;

    for (i = 0; i < NUM_OUTPUTS; i++)
        m.arEvalMove[i] = 0.0;

    ml.cMoves++;

    // g_assert(pml->cMoves < MAX_INCOMPLETE_MOVES);
}



function CopyKey(ks, kd) {
	kd[0]=ks[0],kd[1]=ks[1],kd[2]=ks[2],kd[3]=ks[3],kd[4]=ks[4],kd[5]=ks[5],kd[6]=ks[6];
}

function Noise(ec, anBoard, iOutput) {
    let r;

    if (ec.fDeterministic) {
        let auchBoard, auch;
        let i;

        for (i = 0; i < 25; i++) {
            auchBoard[i << 1] = anBoard[0][i];
            auchBoard[(i << 1) + 1] = anBoard[1][i];
        }

        auchBoard[0] += iOutput;
		auch = md5(auchBoard, null, true);
        // md5_buffer(auchBoard, 50, auch);

        /* We can't use a Box-Muller transform here, because generating
         * a point in the unit circle requires a potentially unbounded
         * number of integers, and all we have is the board.  So we
         * just take the sum of the bytes in the hash, which (by the
         * central limit theorem) should have a normal-ish distribution. */

        r = 0.0;
        for (i = 0; i < 16; i++)
            r += auch[i];

        r -= 2040.0;
        r /= 295.6;
    } else {
        /* Box-Muller transform of a point in the unit circle. */
        let x, y;

        do {
            // x = (float) irand(&rc) * 2.0 / UB4MAXVAL - 1.0;
            x = (Math.random() * 0xffffffff) * 2.0 / UB4MAXVAL - 1.0;
            y = (Math.random() * 0xffffffff) * 2.0 / UB4MAXVAL - 1.0;
            r = x * x + y * y;
        } while (r > 1.0 || r == 0.0);

        r = y * Math.sqrt(-2.0 * Math.log(r) / r);
    }

    r *= ec.rNoise;

    if (iOutput == OUTPUT_WINGAMMON || iOutput == OUTPUT_LOSEGAMMON)
        r *= 0.25;
    else if (iOutput == OUTPUT_WINBACKGAMMON || iOutput == OUTPUT_LOSEBACKGAMMON)
        r *= 0.01;

    return r;
}

function EvalKey(ec, nPlies, ci, fCubefulEquity) {

    var iKey;
    /*
     * Bit 00-03: nPlies
     * Bit 04   : fCubeful
     * Bit 05   : fMove
     * Bit 06   : fUsePrune
     * Bit 07-12: anScore[ 0 ]
     * Bit 13-18: anScore[ 1 ]
     * Bit 19-22: log2(nCube)
     * Bit 23-24: fCubeOwner
     * Bit 25   : fCrawford
     * Bit 26   : fJacoby
     * Bit 27   : fBeavers
     */

    iKey = (nPlies | (ec.fCubeful << 4) | (ci.fMove << 5));

    if (nPlies)
        iKey ^= ((ec.fUsePrune) << 6);


    if (nPlies || fCubefulEquity) {
        /* In match play, the score and cube value and position are important. */
        if (ci.nMatchTo)
            iKey ^=
                ((ci.nMatchTo - ci.anScore[ci.fMove] - 1) << 7) ^
                ((ci.nMatchTo - ci.anScore[1 - ci.fMove] - 1) << 13) ^
                (LogCube(ci.nCube) << 19) ^
                ((ci.fCubeOwner < 0 ? 2 : ci.fCubeOwner == ci.fMove) << 23) ^ (ci.fCrawford << 25);
        else if (ec.fCubeful || fCubefulEquity)
            /* in cubeful money games the cube position and rules are important. */
            iKey ^=
                ((ci.fCubeOwner < 0 ? 2 :
                  ci.fCubeOwner == ci.fMove) << 23) ^ (ci.fJacoby << 26) ^ (ci.fBeavers << 27);

        if (fCubefulEquity)
            iKey ^= 0x6a47b47e;
    }

    return iKey;

}


function LogCube(n) {
    let i = 0;

    while (n >>= 1)
        i++;

    return i;
}

function msb32(n) {
    let b = 0;

	const step = x => { if (n >= 1 << x) b += x, n >>= x };
    step(16);
    step(8);
    step(4);
    step(2);
    step(1);

    return b;
}

function ComputeTable0() {
    let i, c, n0, n1;

    for (i = 0; i < 0x1000; i++) {
        c = 0;

        for (n0 = 0; n0 <= 5; n0++)
            for (n1 = 0; n1 <= n0; n1++)
                if (!(i & (1 << (n0 + n1 + 1))) && !((i & (1 << n0)) && (i & (1 << n1))))
                    c += (n0 == n1) ? 1 : 2;

        anEscapes[i] = c;
    }
}

function Escapes(anBoard, n) {

    let i, af = 0, m;

    m = (n < 12) ? n : 12;

    for (i = 0; i < m; i++)
        af |= (anPoint[anBoard[24 + i - n]] << i);

    return anEscapes[af];
}

function ComputeTable1() {
    let i, c, n0, n1, low;

    anEscapes1[0] = 0;

    for (i = 1; i < 0x1000; i++) {
        c = 0;

        low = 0;
        while (!(i & (1 << low))) {
            ++low;
        }

        for (n0 = 0; n0 <= 5; n0++)
            for (n1 = 0; n1 <= n0; n1++) {

                if ((n0 + n1 + 1 > low) && !(i & (1 << (n0 + n1 + 1))) && !((i & (1 << n0)) && (i & (1 << n1)))) {
                    c += (n0 == n1) ? 1 : 2;
                }
            }

        anEscapes1[i] = c;
    }
}

function Escapes1(anBoard, n) {

    let i, af = 0, m;

    m = (n < 12) ? n : 12;

    for (i = 0; i < m; i++)
        af |= (anPoint[anBoard[24 + i - n]] << i);

    return anEscapes1[af];
}

function ComputeTable() {
    ComputeTable0();
    ComputeTable1();

	console.groupCollapsed('Compute table');
	console.debug(anEscapes[0], anEscapes[anEscapes.length - 1]);
	console.debug(anEscapes1[0], anEscapes1[anEscapes1.length - 1]);
	console.groupEnd();
}

function GetECF3(arCubeful, cci, arCf, aci) {

    let i, ici;
    let rND, rDT, r = { rDP: 0 };

    for (ici = 0, i = 0; ici < cci; ici++, i += 2) {

        if (aci[i + 1].nCube > 0) {

            /* cube available */

            rND = arCf[i];

            if (aci[0].nMatchTo)
                rDT = arCf[i + 1];
            else
                rDT = 2.0 * arCf[i + 1];

            GetDPEq(r, aci[i]);

            if (rDT >= rND && r.rDP >= rND) {

                /* double */

                if (rDT >= r.rDP)
                    /* pass */
                    arCubeful[ici] = r.rDP;
                else
                    /* take */
                    arCubeful[ici] = rDT;

            } else {

                /* no double */

                arCubeful[ici] = rND;

            }


        } else {

            /* no cube available: always no double */

            arCubeful[ici] = arCf[i];

        }

    }

}

function fDoCubeful(ci) {

    if (ci.anScore[0] + ci.nCube >= ci.nMatchTo && ci.anScore[1] + ci.nCube >= ci.nMatchTo)
        /* cube is dead */
        return false;

    if (ci.anScore[0] == ci.nMatchTo - 2 && ci.anScore[1] == ci.nMatchTo - 2)
        /* score is -2,-2 */
        return false;

    if (ci.fCrawford)
        /* cube is dead in Crawford game */
        return false;

    return true;
}

function MoneyLive(rW, rL, p, ci) {

    if (ci.fCubeOwner == -1) {

        /* centered cube */
        let rTP = (rL - 0.5) / (rW + rL + 0.5);
        let rCP = (rL + 1.0) / (rW + rL + 0.5);

        if (p < rTP)
            /* linear interpolation between
             * (0,-rL) and ( rTP,-1) */
            return (ci.fJacoby) ? -1.0 : (-rL + (-1.0 + rL) * p / rTP);
        else if (p < rCP)
            /* linear interpolation between
             * (rTP,-1) and (rCP,+1) */
            return -1.0 + 2.0 * (p - rTP) / (rCP - rTP);
        else
            /* linear interpolation between
             * (rCP,+1) and (1,+rW) */
            return (ci.fJacoby) ? 1.0 : (+1.0 + (rW - 1.0) * (p - rCP) / (1.0 - rCP));

    } else if (ci.fCubeOwner == ci.fMove) {

        /* owned cube */

        /* cash point */
        let rCP = (rL + 1.0) / (rW + rL + 0.5);

        if (p < rCP)
            /* linear interpolation between
             * (0,-rL) and (rCP,+1) */
            return -rL + (1.0 + rL) * p / rCP;
        else
            /* linear interpolation between
             * (rCP,+1) and (1,+rW) */
            return +1.0 + (rW - 1.0) * (p - rCP) / (1.0 - rCP);

    } else {

        /* unavailable cube */

        /* take point */
        let rTP = (rL - 0.5) / (rW + rL + 0.5);

        if (p < rTP)
            /* linear interpolation between
             * (0,-rL) and ( rTP,-1) */
            return -rL + (-1.0 + rL) * p / rTP;
        else
            /* linear interpolation between
             * (rTP,-1) and (1,rW) */
            return -1.0 + (rW + 1.0) * (p - rTP) / (1.0 - rTP);

    }

}

function GetDPEq(r, ci) {

	let fCube, fPostCrawford;

    if (!ci.nMatchTo) {

        /* Money game:
         * Double, pass equity for money game is 1.0 points, since we always
         * calculate equity normed to a 1-cube.
         * Take the double branch if the cube is centered or I own the cube. */

        if ('rDPEq' in r)
             r.rDPEq = 1.0;

        fCube = (ci.fCubeOwner == -1) || (ci.fCubeOwner == ci.fMove);

		if ('fCube' in r)
			r.fCube = fCube;
    } else {

        /* Match play:
         * Equity for double, pass is found from the match equity table.
         * Take the double branch is I can/will use cube:
         * - if it is not the Crawford game,
         * - and if the cube is not dead,
         * - and if it is post-Crawford and I'm trailing
         * - and if I have access to the cube.
         */

        /* FIXME: equity for double, pass */
        fPostCrawford = !ci.fCrawford &&
            (ci.anScore[0] == ci.nMatchTo - 1 || ci.anScore[1] == ci.nMatchTo - 1);

        fCube = (!ci.fCrawford) &&
            (ci.anScore[ci.fMove] + ci.nCube < ci.nMatchTo) &&
            (!(fPostCrawford && (ci.anScore[ci.fMove] == ci.nMatchTo - 1)))
            && ((ci.fCubeOwner == -1) || (ci.fCubeOwner == ci.fMove));

        if ('rDPEq' in r)
            r.rDPEq =
                getME(ci.anScore[0], ci.anScore[1], ci.nMatchTo,
                      ci.fMove, ci.nCube, ci.fMove, ci.fCrawford, aafMET, aafMETPostCrawford);

        if ('fCube' in r)
            r.fCube = fCube;

    }

    return fCube;

}

function EvalBearoff2(anBoard, arOutput, bgv, nnStates) {
	return bc2 ? BearoffEval(bc2, anBoard, arOutput) : 0;
}

function EvalBearoff1(anBoard, arOutput, bgv, nnStates) {
    return bc1 ? BearoffEval(bc1, anBoard, arOutput) : 0;
}

function raceBGprob(anBoard, side, bgv) {
    let totMenHome = 0
		, totPipsOp = 0
    	, i
    	, dummy = initBoard();

    for (i = 0; i < 6; ++i) {
        totMenHome += anBoard[side][i];
    }

    for (i = 22; i >= 18; --i) {
        totPipsOp += anBoard[1 - side][i] * (i - 17);
    }

    if (!((totMenHome + 3) / 4 - (side == 1 ? 1 : 0) <= (totPipsOp + 2) / 3)) {
        return 0.0;
    }

    for (i = 0; i < 25; ++i) {
        dummy[side][i] = anBoard[side][i];
    }

    for (i = 0; i < 6; ++i) {
        dummy[1 - side][i] = anBoard[1 - side][18 + i];
    }

    for (i = 6; i < 25; ++i) {
        dummy[1 - side][i] = 0;
    }

    {
        let p = 0.0;
        let bgp = getRaceBGprobs(dummy[1 - side]);
        if (bgp && bc1) {
            let k = PositionBearoff(anBoard[side], bc1.nPoints, bc1.nChequers)
            	, aProb = new Uint16Array(32)
				, j
				, scale = (side == 0) ? 36 : 1;

            BearoffDist(bc1, k, null, null, null, aProb, null);

            for (j = 1 - side; j < RBG_NPROBS; j++) {
                let sum = 0;
                scale *= 36;
                for (i = 1; i <= j + side; ++i) {
                    sum += aProb[i];
                }
                p += bgp[j] / scale * sum;
            }

            p /= 65535.0;

        } else {
            let ap = new Float32Array(5).fill(0);

            if (PositionBearoff(dummy[0], 6, 15) > 923 || PositionBearoff(dummy[1], 6, 15) > 923) {
                EvalBearoff1(dummy, ap, bgv, null);
            } else {
                EvalBearoff2(dummy, ap, bgv, null);
            }

            p = (side == 1 ? ap[0] : 1 - ap[0]);
        }

        return Math.min(p, 1.0);
    }
}

function EvalRaceBG(anBoard, arOutput, bgv) 
/* anBoard[1] is on roll */
{
    /* total men for side not on roll */
    let totMen0 = 0;

	/* total men for side on roll */
	let totMen1 = 0;

    /* a set flag for every possible outcome */
    let any = 0;

    let i;

    for (i = 23; i >= 0; --i) {
        totMen0 += anBoard[0][i];
        totMen1 += anBoard[1][i];
    }

    if (totMen1 == 15) {
        any |= OG_POSSIBLE;
    }

    if (totMen0 == 15) {
        any |= G_POSSIBLE;
    }

    if (any) {
        if (any & OG_POSSIBLE) {
            for (i = 23; i >= 18; --i) {
                if (anBoard[1][i] > 0) {
                    break;
                }
            }
            if (i >= 18) {
                any |= OBG_POSSIBLE;
            }
        }

        if (any & G_POSSIBLE) {
            for (i = 23; i >= 18; --i) {
                if (anBoard[0][i] > 0) {
                    break;
                }
            }

            if (i >= 18) {
                any |= BG_POSSIBLE;
            }
        }
    }

    if (any & (BG_POSSIBLE | OBG_POSSIBLE)) {
        /* side that can have the backgammon */
        let side = (any & BG_POSSIBLE) ? 1 : 0;

        let pr = raceBGprob(anBoard, side, bgv);

        if (pr > 0.0) {
            if (side == 1) {
                arOutput[OUTPUT_WINBACKGAMMON] = pr;

                if (arOutput[OUTPUT_WINGAMMON] < arOutput[OUTPUT_WINBACKGAMMON]) {
                    arOutput[OUTPUT_WINGAMMON] = arOutput[OUTPUT_WINBACKGAMMON];
                }
            } else {
                arOutput[OUTPUT_LOSEBACKGAMMON] = pr;

                if (arOutput[OUTPUT_LOSEGAMMON] < arOutput[OUTPUT_LOSEBACKGAMMON]) {
                    arOutput[OUTPUT_LOSEGAMMON] = arOutput[OUTPUT_LOSEBACKGAMMON];
                }
            }
        } else {
            if (side == 1) {
                arOutput[OUTPUT_WINBACKGAMMON] = 0.0;
            } else {
                arOutput[OUTPUT_LOSEBACKGAMMON] = 0.0;
            }
        }
    }
}

function EvalRace(anBoard, arOutput, bgv, nnStates) {
    const arInput = new Float32Array(NUM_RACE_INPUTS);

    CalculateRaceInputs(anBoard, arInput);

    if (NeuralNetEvaluate(nnRace, arInput, arOutput, nnStates ? nnStates + (PositionClass.CLASS_RACE - PositionClass.CLASS_RACE) : null))
        return -1;

    /* special evaluation of backgammons overrides net output */

    EvalRaceBG(anBoard, arOutput, bgv);

    /* sanity check will take care of rest */

    return 0;
}

function EvalContact(anBoard, arOutput, bgv, nnStates) {
    const arInput = new Float32Array(NUM_INPUTS);

    CalculateContactInputs(anBoard, arInput);

    return NeuralNetEvaluate(nnContact, arInput, arOutput, nnStates ? nnStates[PositionClass.CLASS_CONTACT - PositionClass.CLASS_RACE] : null);
}

function EvalCrashed(anBoard, arOutput,bgv, nnStates) {
    const arInput = new Float32Array(NUM_INPUTS);

    CalculateCrashedInputs(anBoard, arInput);

    return NeuralNetEvaluate(nnCrashed, arInput, arOutput, nnStates ? nnStates[PositionClass.CLASS_CRASHED - PositionClass.CLASS_RACE] : null);
}

function EvalOver(anBoard, arOutput, bgv) {
    let i, c;
    let n = anChequers[bgv];

    for (i = 0; i < 25; i++)
        if (anBoard[0][i])
            break;

    if (i == 25) {
        /* opponent has no pieces on board; player has lost */
        arOutput[OUTPUT_WIN] = arOutput[OUTPUT_WINGAMMON] = arOutput[OUTPUT_WINBACKGAMMON] = 0.0;

        for (i = 0, c = 0; i < 25; i++)
            c += anBoard[1][i];

        if (c == n) {
            /* player still has all pieces on board; loses gammon */
            arOutput[OUTPUT_LOSEGAMMON] = 1.0;

            for (i = 18; i < 25; i++)
                if (anBoard[1][i]) {
                    /* player still has pieces in opponent's home board;
                     * loses backgammon */
                    arOutput[OUTPUT_LOSEBACKGAMMON] = 1.0;

                    return 0;
                }

            arOutput[OUTPUT_LOSEBACKGAMMON] = 0.0;

            return 0;
        }

        arOutput[OUTPUT_LOSEGAMMON] = arOutput[OUTPUT_LOSEBACKGAMMON] = 0.0;

        return 0;
    }

    for (i = 0; i < 25; i++)
        if (anBoard[1][i])
            break;

    if (i == 25) {
        /* player has no pieces on board; wins */
        arOutput[OUTPUT_WIN] = 1.0;
        arOutput[OUTPUT_LOSEGAMMON] = arOutput[OUTPUT_LOSEBACKGAMMON] = 0.0;

        for (i = 0, c = 0; i < 25; i++)
            c += anBoard[0][i];

        if (c == n) {
            /* opponent still has all pieces on board; win gammon */
            arOutput[OUTPUT_WINGAMMON] = 1.0;

            for (i = 18; i < 25; i++)
                if (anBoard[0][i]) {
                    /* opponent still has pieces in player's home board;
                     * win backgammon */
                    arOutput[OUTPUT_WINBACKGAMMON] = 1.0;

                    return 0;
                }

            arOutput[OUTPUT_WINBACKGAMMON] = 0.0;

            return 0;
        }

        arOutput[OUTPUT_WINGAMMON] = arOutput[OUTPUT_WINBACKGAMMON] = 0.0;
    }

    return 0;

}

function MakeCubePos(aciCubePos, cci, fTop, aci, fInvert) {
    let i, ici;

    for (ici = 0, i = 0; ici < cci; ici++) {

        /* no double */

        if (aciCubePos[ici].nCube > 0) {

            SetCubeInfo(aci[i],
                        aciCubePos[ici].nCube,
                        aciCubePos[ici].fCubeOwner,
                        fInvert ?
                        1 - aciCubePos[ici].fMove : aciCubePos[ici].fMove,
                        aciCubePos[ici].nMatchTo,
                        aciCubePos[ici].anScore,
                        aciCubePos[ici].fCrawford,
                        aciCubePos[ici].fJacoby, aciCubePos[ici].fBeavers, aciCubePos[ici].bgv);

        } else {

            aci[i].nCube = -1;

        }

        i++;

        if (!fTop && aciCubePos[ici].nCube > 0 && GetDPEq({}, aciCubePos[ici]))
            /* we may double */
            SetCubeInfo(aci[i],
                        2 * aciCubePos[ici].nCube,
                        1 - aciCubePos[ici].fMove,
                        fInvert ?
                        1 - aciCubePos[ici].fMove : aciCubePos[ici].fMove,
                        aciCubePos[ici].nMatchTo,
                        aciCubePos[ici].anScore,
                        aciCubePos[ici].fCrawford,
                        aciCubePos[ici].fJacoby, aciCubePos[ici].fBeavers, aciCubePos[ici].bgv);
        else
            /* mark cube position as unavailable */
            aci[i].nCube = -1;

        i++;


    }                           /* loop cci */

}

function GetCubePrimeValue(i, j, nCubeValue) {

    if ((i < 2 * nCubeValue) && (j >= 2 * nCubeValue))

        /* automatic double */

        return 2 * nCubeValue;
    else
        return nCubeValue;

}

function GetPoints(arOutput, ci, arCP) {

    /*
     * Input:
     * - arOutput: we need the gammon and backgammon ratios
     *   (we assume arOutput is evaluate for pci -> fMove)
     * - anScore: the current score.
     * - nMatchTo: matchlength
     * - pci: value of cube, who's turn is it
     * 
     *
     * Output:
     * - arCP : cash points with live cube
     * These points are necessary for the linear
     * interpolation used in cubeless -> cubeful equity 
     * transformation.
     */

    /* Match play */

    /* normalize score */

    let i = ci.nMatchTo - ci.anScore[0] - 1;
    let j = ci.nMatchTo - ci.anScore[1] - 1;

    let nCube = ci.nCube;

    let arCPLive = [new Float32Array(MAXCUBELEVEL), new Float32Array(MAXCUBELEVEL)]
    	, arCPDead = [new Float32Array(MAXCUBELEVEL), new Float32Array(MAXCUBELEVEL)]
		, arG = new Float32Array(2)
		, arBG = Float32Array(2)
		;

    let rDP, rRDP, rDTW, rDTL;

    let nDead, n, nMax, nCubeValue, k;


    let aarMETResults = [
		new Float32Array(MetIndeces.DTLBP1 + 1),
		new Float32Array(MetIndeces.DTLBP1 + 1)
	];

    /* Gammon and backgammon ratio's. 
     * Avoid division by zero in extreme cases. */

    if (!ci.fMove) {

        /* arOutput evaluated for player 0 */

        if (arOutput[OUTPUT_WIN] > 0.0) {
            arG[0] = (arOutput[OUTPUT_WINGAMMON] - arOutput[OUTPUT_WINBACKGAMMON]) / arOutput[OUTPUT_WIN];
            arBG[0] = arOutput[OUTPUT_WINBACKGAMMON] / arOutput[OUTPUT_WIN];
        } else {
            arG[0] = 0.0;
            arBG[0] = 0.0;
        }

        if (arOutput[OUTPUT_WIN] < 1.0) {
            arG[1] = (arOutput[OUTPUT_LOSEGAMMON] - arOutput[OUTPUT_LOSEBACKGAMMON]) / (1.0 - arOutput[OUTPUT_WIN]);
            arBG[1] = arOutput[OUTPUT_LOSEBACKGAMMON] / (1.0 - arOutput[OUTPUT_WIN]);
        } else {
            arG[1] = 0.0;
            arBG[1] = 0.0;
        }

    } else {

        /* arOutput evaluated for player 1 */

        if (arOutput[OUTPUT_WIN] > 0.0) {
            arG[1] = (arOutput[OUTPUT_WINGAMMON] - arOutput[OUTPUT_WINBACKGAMMON]) / arOutput[OUTPUT_WIN];
            arBG[1] = arOutput[OUTPUT_WINBACKGAMMON] / arOutput[OUTPUT_WIN];
        } else {
            arG[1] = 0.0;
            arBG[1] = 0.0;
        }

        if (arOutput[OUTPUT_WIN] < 1.0) {
            arG[0] = (arOutput[OUTPUT_LOSEGAMMON] - arOutput[OUTPUT_LOSEBACKGAMMON]) / (1.0 - arOutput[OUTPUT_WIN]);
            arBG[0] = arOutput[OUTPUT_LOSEBACKGAMMON] / (1.0 - arOutput[OUTPUT_WIN]);
        } else {
            arG[0] = 0.0;
            arBG[0] = 0.0;
        }
    }

    /* Find out what value the cube has when you or your
     * opponent give a dead cube. */

    nDead = nCube;
    nMax = 0;

    while ((i >= 2 * nDead) && (j >= 2 * nDead)) {
        nMax++;
        nDead *= 2;
    }

    for (nCubeValue = nDead, n = nMax; n >= 0; nCubeValue >>= 1, n--) {

        /* Calculate dead and live cube cash points.
         * See notes by me (Joern Thyssen) available from the
         * 'doc' directory.  (FIXME: write notes :-) ) */

        /* Even though it's a dead cube we take account of the opponents
         * automatic redouble. */

        /* Dead cube cash point for player 0 */

        getMEMultiple(ci.anScore[0], ci.anScore[1], ci.nMatchTo, nCubeValue, GetCubePrimeValue(i, j, nCubeValue), /* 0 */
                      GetCubePrimeValue(j, i, nCubeValue),      /* 1 */
                      ci.fCrawford, aafMET, aafMETPostCrawford, aarMETResults[0], aarMETResults[1]);

        for (k = 0; k < 2; k++) {



            /* Live cube cash point for player */

            if ((i < 2 * nCubeValue) || (j < 2 * nCubeValue)) {

                rDTL = (1.0 - arG[!k] - arBG[!k]) * aarMETResults[k][k ? DTLP1 : DTLP0]
                    + arG[!k] * aarMETResults[k][k ? DTLGP1 : DTLGP0]
                    + arBG[!k] * aarMETResults[k][k ? DTLBP1 : DTLBP0];


                rDP = aarMETResults[k][DP];

                rDTW = (1.0 - arG[k] - arBG[k]) * aarMETResults[k][k ? DTWP1 : DTWP0]
                    + arG[k] * aarMETResults[k][k ? DTWGP1 : DTWGP0]
                    + arBG[k] * aarMETResults[k][k ? DTWBP1 : DTWBP0];

                arCPDead[k][n] = (rDTL - rDP) / (rDTL - rDTW);

                /* The doubled cube is going to be dead */
                arCPLive[k][n] = arCPDead[k][n];

            } else {

                /* Doubled cube is alive */

                /* redouble, pass */
                rRDP = aarMETResults[k][DTL];

                /* double, pass */
                rDP = aarMETResults[k][DP];

                /* double, take win */

                rDTW = (1.0 - arG[k] - arBG[k]) * aarMETResults[k][DTW]
                    + arG[k] * aarMETResults[k][DTWG]
                    + arBG[k] * aarMETResults[k][DTWB];

                arCPLive[k][n] = 1.0 - arCPLive[!k][n + 1] * (rDP - rDTW) / (rRDP - rDTW);

            }

        }                       /* loop k */

    }

    /* return cash point for current cube level */

    arCP[0] = arCPLive[0][0];
    arCP[1] = arCPLive[1][0];



    return 0;

}

function PipCount(anBoard, anPips) {

    anPips[0] = 0;
    anPips[1] = 0;

    for (let i = 0; i < 25; i++) {
        anPips[0] += anBoard[0][i] * (i + 1);
        anPips[1] += anBoard[1][i] * (i + 1);
    }
}

function newArray(n, init) {
	const a = new Array(n);

	for (let i = 0; i < n; ++i)
		a[i] = init();

	return a;	
}


function printBoard(anBoard) {

	// console.debug(anBoard);
	console.log(dumpBoard(anBoard));
}

function dumpBoard(anBoard) {
	const o = Array.from(anBoard[1])
	const x = Array.from(anBoard[0]);

	let s = '+13-14-15-16-17-18------19-20-21-22-23-24-+\n';

	for (let i = 0, j; i < 6; ++i) {

		s += '|';

		for (j = 11; j >= 6; --j) {

			s += (o[j] > i) ? ' O ' : (x[23 - j] > i) ? ' X ' : '   '; 
		}

		s += '| ' + (x[24] > i ? 'X': ' ') + ' |';

		for (; j >= 0; --j) {
			s += (o[j] > i) ? ' O ' : (x[23 - j] > i) ? ' X ' : '   '; 
		}

		s += '|\n';

	}

	s += '|                  |BAR|                  |\n';

	for (let i = 5, j; i >= 0; --i) {

		s += '|';

		for (j = 11; j >= 6; --j) {

			s += (o[23 - j] > i) ? ' O ' : (x[j] > i) ? ' X ' : '   '; 
		}

		// s += '|   |';
		s += '| ' + (o[24] > i ? 'O': ' ') + ' |';

		for (; j >= 0; --j) {
			s += (o[23 - j] > i) ? ' O ' : (x[j] > i) ? ' X ' : '   '; 
		}

		s += '|\n';

	}

	s += '+12-11-10--9--8--7-------6--5--4--3--2--1-+\n';

	return s;
}


init();

const game = createGame();

self.onmessage = async (event) => {
	if (typeof event.data == 'string') {

		switch (event.data) {

			case 'SHUTDOWN':
			self.close();
			break;
		}

		return;
	}

	const { type, id, state } = event.data;

	game.init(id, state);

	try {
		switch (type) {

			case 'play': {
				const moves = game.play(state.dices);

				self.postMessage({
					id,
					type: 'move',
					result: moves
				});
			}
			break;
		}
	} catch (error) {
		self.postMessage({
			type: 'error',
			error: error.message
		});
	}
}