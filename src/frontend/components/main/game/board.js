export class Board {
	constructor(ctx) {
		this.ctx = ctx;
	}

	resize(width, height) {
		this.width = width;
		this.height = height;
	}

	onClick(state, x, y) {
		console.debug('Board on click:', x, y);
	}

	draw(state) {
		throw new Error('draw() must be implemented');
	}
}

export class ChessBoard extends Board {

	static ratio = 1;

	draw(state) {
		const { ctx, width, height } = this;

		console.trace('Draw chess');

		ctx.clearRect(0, 0, width, height);

		// draw chess board...

		
		ctx.beginPath();
		ctx.moveTo(0, 0);
		ctx.lineTo(width, height);
		ctx.moveTo(width, 0);
		ctx.lineTo(0, height);
		ctx.strokeStyle = 'red';
		ctx.stroke();

		// Draw a border
		ctx.strokeStyle = 'black';
		ctx.strokeRect(0, 0, width, height);
	}
}

export class BackgammonBoard extends Board {

	static ratio = 4 / 3;

	#worker;
	#pending = new Map();

	init(color='white') {
		const state = {
			board: new Int8Array([-2, 0, 0, 0, 0, 5, 0, 3, 0, 0, 0, -5, 5, 0, 0, 0, -3, 0, -5, 0, 0, 0, 0, 2]),
			color,
			onmove: 'white',
			played: [],
			off: [0, 0],
			bar: [0, 0]
		};

		if (state.onmove == 'white') {
			this.roll(state);
		}

		return state;
	}

	onClick(state, x, y) {

		const { status, onmove, board, dices, moves, played, off, bar } = state;

		const buildMove = () => {
			state.onmove = 'black';

			this.roll(state);

			const move = { dices: state.dices, played };
			console.debug('Build move:', move);

			return [ state, move ];
		}

		if (onmove == 'white' && !hasMoves())
			return buildMove();


		const { width, height } = this;
		const w = width, h = height, p = 0.02;

		const xp = x / w * 50;
		const yp = y / h * 50;

		let pt = -1;

		if (xp > 27 && xp < 45 && yp > 2 && yp < 22) 
	  		pt = Math.floor((xp - 27) / 3) + 18;
		else if (xp > 5 && xp < 23 && yp > 2 && yp < 22) 
			pt = Math.floor((xp - 5) / 3) + 12;
		else if (xp > 5 && xp < 23 && yp > 28 && yp < 48) 
			pt = 11 - Math.floor((xp - 5) / 3);
		else if (xp > 27 && xp < 45 && yp > 28 && yp < 48) 
			pt = 5 - Math.floor((xp - 27) / 3);


		if (pt == -1) {
			// if (xp > 46 && xp < 49 && yp > 2 && yp < 22) 
	  		// 	pt = "offWhite";
			// else if (xp > 46 && xp < 49 && yp > 28 && yp < 48) 
			// 	pt = "offBlack";

			// if (state.dices && state.onmove == 'white' && xp > 10.5 && xp < 17.5 && yp > 23 && yp < 27) {
			// 	state.dices.reverse();
			// 	return state;
			// }

			if (dices && onmove == 'white' && xp > 32.5 && xp < 39.5 && yp > 23 && yp < 27) {

				console.debug('On dices click', dices, moves);

				if (dices[0] == dices[1]) return;
				if (moves.length < 2) return; // already played moves

			 	dices.reverse();
				moves.reverse();

				// this.draw(state);

			 	return [ state ];
			}

			if (xp > 23.5 && xp < 26.5) {
				console.debug('Bar click');

				if (bar[0] == 0) return;

				barMove();

				if (bar[0] > 0 || moves.length == 0) 
					return buildMove();


				// check valid moves left
				if (!hasMoves())
					return buildMove();
				
				return [state];
			}

		}
		else {
			
			if (onmove != 'white') return; // not your turn
			if (bar[0] > 0) return; // checker men on the bar
			if (board[pt] <= 0) return; // not your checker or empty

			if (playMove(pt)) {

				if (moves.length == 0) 
					return buildMove();
				

				// this.draw(state);

				return [ state ];
			}
		}

		// console.debug('Backgammon click:', pt);

		function hasMoves() {
			if (bar[0] > 0) {
				return board[24 - dices[0]] > -2 || board[24 - dices[1]] > -2;
			}

			const canOut = allInPlace();

			if (canOut) {
				for (let i = 0; i < 6; ++i)
					if (board[i] > 0 && canMoveOut(i)) return true;
			}
			else {
				for (let i = 1; i < 24; ++i)
					if (board[i] > 0 && canMove(i)) return true;
			}

			return false;

			function canMoveOut(i) {
				for (const m of moves) {
					let j = i - m;
					if (j < 0 || board[j] > -2) return true;
				}

				return false;
			}

			function canMove(i) {
				for (const m of moves) {
					let j = i - m;
					if (board[j] > -2) return true;
				}

				return false;
			}

		}

		function allInPlace() {
			let inPlace = 0;
			for (let i = 0; i < 6; ++i)
				if (board[i] > 0)
					inPlace += board[i];

			return inPlace + off[0] == 15;
		}

		function playMove(index) {

			let dst = index - moves[0];

			if (allInPlace() && dst < 0) {
				board[index]--;
				off[0]++;

				const die = moves.shift();

				played.push({ from: index, to: -1, die });

				if (off[0] == 15)
					state.status = 'win';

				return true;
			}

			
			
			if (dst >= 0) {
				if (board[dst] > -2) {
					move(index, dst);

					return true;
				}
			}

			if (moves.length > 1) {

				dst = index - moves[1];
				if (dst >= 0) {
					if (board[dst] > -2) {
						moves.reverse();
						dices.reverse();

						move(index, dst);

						return true;
					}
				}
			}

			function move(from, to) {

				const die = moves.shift();

				board[from]--;

				if (to == -1) {
					off[0]++;
				}
				else if (board[to] == -1) {
					bar[1]++;
					board[to] = 1;
				}
				else {
					board[to]++;
				}

				console.debug('Player move:', from, '=>', to);

				played.push({ from, to, die });

				if (off[0] == 15) {
					// game over (win)
					state.status = 'win';
				}
			}

		}

		function barMove() {
			if (dices[0] == dices[1]) {
					
				const to = 24 - dices[0];

				if (board[to] > -2) {
					if (board[to] == -1) {
						bar[1]++;
						board[to] = 0;
					}

					const n = Math.min(bar[0], 4);

					board[to] += n;
					bar[0] -= n;

					moves.splice(0, n);

					for (let i = 0; i < n; ++i)
						played.push({ from: 24, to, die: dices[0] });
				}

				return;
			}

			if (move(dices[0])) {
				moves.shift();

				if (bar[0] > 0 && move(dices[1]))
					moves.shift();
			}
			else if (move(dices[1])) {
				moves.pop();
			}

			function move(die) {

				let i = 24 - die;

				if (board[i] > -2) {

					if (board[i] == -1) {
						bar[1]++;
						board[i] = 0;
					}

					board[i]++;
					bar[0]--;

					played.push({ from: 24, to: i, die });
					
					return true;
				}

				return false;
			}
		}
	}

	roll(state) {

		const dices = [
			Math.floor(Math.random() * 6) + 1,
			Math.floor(Math.random() * 6) + 1
		];

		// const dices = [5, 6];

		const equal = dices[0] == dices[1];
		const moves = equal ? [ dices[0],  dices[0], dices[0], dices[0] ] : [ dices[0],  dices[1] ];

		state.dices = dices;
		state.moves = moves;

		// if (state.onmove == 'white') {

		// 	this.#playForcedMoves(state);


		// }

	}

	async playAiMove(id, state) {
		this.#loadWorker();

		const played = state.played;
		state.played = [];

		const play = () => {


			return new Promise((resolve, reject) => {

				this.#pending.set(id, { state, resolve, reject });

				this.#worker.postMessage({
					id,
					type: 'play',
					state: {
						board: state.board,
						dices: state.dices,
						bar: state.bar,
						played
					}
				});
			});
		}

		const res = await play();
		//console.debug('AI move:', moves);

		const { board, off, bar } = state;
		const moves = res.map(([from, to]) => ({ from: normalize(from), to: normalize(to) }));

		state.opPlayed = moves;

		for (const { from, to } of moves) {

			if (to == -1) 
				off[1]++;
			else if (board[to] == 1) {
				bar[0]++
				board[to] = -1;
			}
			else 
				board[to]--;

			if (from == 24)
				bar[1]--
			else
				board[from]++;
		}

		state.onmove = 'white';

		if (off[1] == 15) {
			state.status = 'loss';
		}
		else {
			this.roll(state);
		}

		return state;

		function normalize(pos) {
			return pos >= 0 && pos <= 23 ? 23 - pos : pos;
		}
	}
		

	draw(state) {
		const { ctx, width, height } = this;

		ctx.clearRect(0, 0, width, height);

		const w = width;
		const h = w * 3/4;
		const p = 0.02; 

		const colors = BackgammonBoard.colors(state.color);
		const { board, onmove, dices, bar, off, status, played, opPlayed } = state;

		drawBoard();
		drawCheckers();
		drawCheckersOnTheBar();
		drawCheckersBearedOff();

		if (status) {
			drawButton(status.toUpperCase());
		}
		else {
			drawDices();
		}

		function drawDices() {
			if (!dices) return;

			const size = h*p*4;

			let x = onmove == "white" ? w*p*35.5 - h*p*4 : w*p*14.5
			  	, y = h*p*23;

			// Dices.position = brd.onMove == "black" ? "right" : "left";
			const [diceColor, dotColor] = onmove == "white" 
				? [colors.whiteDiceColor, colors.whiteDiceDotColor]
				: [colors.blackDiceColor, colors.blackDiceDotColor];

			drawDice(x, y, dices[0]);

			x = onmove == "white" ? x + h*p*4 + w*p : x - h*p*4 - w*p;

			drawDice(x, y, dices[1]);
			
			function drawDice(x, y, value) {
				const dots = [];
				ctx.save();
				ctx.fillStyle = diceColor;
				ctx.translate(x, y);
				// roundRect(ctx, 0, 0, size, size, size * 0.1, true, false);

				ctx.beginPath();
				ctx.roundRect(0, 0, size, size, size * 0.1);
				ctx.fill();
		
				//define dot locations
				var padding = 0.25;
				var x, y;
				x = padding * size;
				y = padding * size;
				dots.push({x: x, y: y});
				y = size * 0.5;
				dots.push({x: x, y: y});
				y = size * (1 - padding);
				dots.push({x: x, y: y});
				x = size * 0.5;
				y = size * 0.5;
				dots.push({x: x, y: y});
				x = size * (1 - padding);
				y = padding * size;
				dots.push({x: x, y: y});
				y = size * 0.5;
				dots.push({x: x, y: y});
				y = size * (1 - padding);
				dots.push({x: x, y: y});
		
				var dotsToDraw;
				if (value == 1) dotsToDraw = [3];
				else if (value == 2) dotsToDraw = [0, 6];
				else if (value == 3) dotsToDraw = [0, 3, 6];
				else if (value == 4) dotsToDraw = [0, 2, 4, 6];
				else if (value == 5) dotsToDraw = [0, 2, 3, 4, 6];
				else if (value == 6) dotsToDraw = [0, 1, 2, 4, 5, 6];
				else console.log("Dice value shall be between 1 and 6");
		
				ctx.fillStyle = dotColor;
				for (var i = 0; i < dotsToDraw.length; i++) {
					ctx.beginPath();
					var j = dotsToDraw[i];
					ctx.arc(dots[j].x, dots[j].y, size * 0.07, 0, 2 * Math.PI);
					ctx.fill();
				}

				ctx.restore();
			}
		}

		function drawCheckers() {

			const blackColor = colors.blackCheckerColor
				, whiteColor = colors.whiteCheckerColor;

			for (let i = 0; i < board.length; ++i) {
				const num = board[i];
				if (num == 0) continue;

				if (num > 0) {

					const numHighlight = played.filter(move => move.to == i).length;

					draw(i, num, whiteColor, numHighlight);
				}
				else {

					const numHighlight = opPlayed.filter(move => move.to == i).length;

					draw(i, -num, blackColor, numHighlight);
				}

			}

			function draw(index, num, col, numHighlight=0) {
				let centerx, centery;

				for (let i = 0; i < Math.min(num, 5); ++i) {
					if (index >= 18) {
						centerx = w*p * (28.5 + (index-18) * 3);
						centery = 2*h*p + 1.5*w*p + i*3*w*p;
					} else if (index >= 12) {
						centerx = w*p * (6.5 + (index-12) * 3);
						centery = 2*h*p + 1.5*w*p + i*3*w*p;
					} else if (index >= 6) {
						centerx = w*p * (6.5 + (11-index) * 3);
						centery = 48*h*p - 1.5*w*p - i*3*w*p;
					} else {
						centerx = w*p * (28.5 + (5-index) * 3);
						centery = 48*h*p - 1.5*w*p - i*3*w*p;
					}

					const hl = i >= num - numHighlight;

					drawChecker(centerx, centery, col, hl);
				}

				if (num > 5) {  //draw number to the last checker if they are more then 5
					drawNumber(centerx, centery, num, col == blackColor ? whiteColor : blackColor);
				}

				
			}
		}

		function drawCheckersOnTheBar(){
			

			let x = w*p*25, y;

			for (let i = 0; i < Math.min(bar[0], 4); i++) {
			  	y = h*p*32 + i*w*p*3;
			  	drawChecker(x, y, colors.whiteCheckerColor);
			}

			if (bar[0] > 4) drawNumber(x, y, bar[0] - 3, colors.blackCheckerColor);

			for (let i = 0; i < bar[1]; i++) {
			  	y = h*p*18 - i*w*p*3;
			  	drawChecker(x, y, colors.blackCheckerColor);
			}

			if (bar[1] > 4) drawNumber(x, y, bar[1] - 3, colors.whiteCheckerColor);
		}

		function drawCheckersBearedOff() {
			ctx.save();

			ctx.fillStyle = colors.whiteCheckerColor;
			ctx.lineWidth = 2;

			for (let i = 1; i <= off[0]; i++) {
			  ctx.fillRect(w*p*46, h*p*(48 - i*4/3), w*p*3, h*p*4/3);
			  ctx.strokeRect(w*p*46, h*p*(48 - i*4/3), w*p*3, h*p*4/3);
			}

			ctx.fillStyle = colors.blackCheckerColor;

			for (let i = 0; i < off[1]; i++) {
			  ctx.fillRect(w*p*46, h*p*(2 + i*4/3), w*p*3, h*p*4/3);
			  ctx.strokeRect(w*p*46, h*p*(2 + i*4/3), w*p*3, h*p*4/3);
			}

			ctx.restore();
		}

		function drawChecker(x, y, col, hl) {
			let r = w*p*1.5;

			ctx.save();

			ctx.beginPath();
			if (hl) { //highlight of the active checker by elevating it
				r *= 1.05;
				addShadow();
			}
			ctx.arc(x, y, r*0.99, 0, 2 * Math.PI);
			ctx.fillStyle = col;
			ctx.fill();
			ctx.restore();
			ctx.stroke();
		
			function addShadow() {
				ctx.shadowColor = "#444"; // color
				ctx.shadowBlur = 5; // blur level
				ctx.shadowOffsetX = r * 0.2; // horizontal offset
				ctx.shadowOffsetY = r * 0.2; // vertical offset
			}
		}

		function drawNumber(x, y, num, col) {
			ctx.save();
			ctx.fillStyle = col;
			ctx.font = w*p*1.8 + "px Arial";
			ctx.textBaseline = "middle";
			ctx.textAlign = "center";
			ctx.fillText(num.toString(), x, y);
			ctx.restore();
		}

		function drawBoard() {
			const boardBorderColor = "#663300";
			const boardInnerColor = "#B88A00";
			const triangleColor1 = "#ADAD85";
			const triangleColor2 = "#FF471A";
			const triangleBorderColor = "#444";

			ctx.save();
			ctx.fillStyle = boardBorderColor;
			ctx.fillRect(0, 0, w, h);
			ctx.fillStyle = boardInnerColor;
			ctx.fillRect(w*p, h*p*2, w*p*3, h*p*20); //top left holder
			ctx.fillRect(w*p, h*p*28, w*p*3, h*p*20); //bottom left holder
			ctx.fillRect(w*p*46, h*p*2, w*p*3, h*p*20); //top right holder
			ctx.fillRect(w*p*46, h*p*28, w*p*3, h*p*20); //bottom right holder
			ctx.fillRect(w*p*5, h*p*2, w*p*18, h*p*46); //left board
			ctx.fillRect(w*p*27, h*p*2, w*p*18, h*p*46); //right board

			// draw the 24 triangles
			for (let i = 0; i <= 5; i++) {
			  drawTriangle(5 + i*3, 2, 3, 20, i%2); //top left tiangs
			  drawTriangle(5 + i*3, 48, 3, 20, (i+1)%2); //bottom left triangs
			  drawTriangle(27 + i*3, 2, 3, 20, i%2); //top right triangs
			  drawTriangle(27 + i*3, 48, 3, 20, (i+1)%2); //bottom right triangs
			}

			ctx.restore();

			function drawTriangle(startx, starty, width, height, color) {
				let peak;
				ctx.save();
				ctx.beginPath();
				ctx.moveTo(w * p * startx, h * p * starty);
				peak = starty < 25 ? starty + height : starty - height;
				ctx.lineTo(w * p * (startx + width / 2), h * p * peak);
				ctx.lineTo(w * p * (startx + width), h * p * starty);
				ctx.fillStyle = color == 0 ? triangleColor1 : triangleColor2;
				ctx.strokeStyle = triangleBorderColor;
				ctx.fill();
				ctx.stroke();
				ctx.restore();
			}
		}

		function drawButton(text){

			const btn = new Button(w*p*25, h*p*25, w*p*8, h*p*4, text);
			//btn.onScreen = true;
			// var angle = brd.onMove == "black" ? 0 : Math.PI;
			//const angle = brd.onMove == 0;
			const fontsize = parseInt(btn.height*0.7).toString() + "px";

			ctx.save();
			ctx.translate(btn.x, btn.y);
			//ctx.rotate(angle);
			ctx.translate(-btn.width/2, -btn.height/2);
			ctx.fillStyle = btn.backgroundColor;
			ctx.strokeStyle = btn.borderColor;
			ctx.beginPath();
			ctx.roundRect(0, 0, btn.width, btn.height, h*p*0.7);
			ctx.fill();
			ctx.stroke();

			ctx.fillStyle = btn.textColor;
			ctx.textBaseline = "middle";
			ctx.textAlign = "center";
			ctx.font = "bold " + fontsize + " Arial";
			ctx.fillText(btn.text, btn.width/2, btn.height/2);
			ctx.restore();
		}

		function Button(x, y, width, height, text){
			const buttonBackgroundColor = "#FCBD00";
			const buttonBorderColor = "#333";
			const buttonTextColor = "#FD3200";

			this.x = x;  //take care, x and y specifiy the center of the button!
			this.y = y;
			this.width = width;
			this.height = height;
			this.text = text;
			this.backgroundColor = buttonBackgroundColor;
			this.borderColor = buttonBorderColor;
			this.textColor = buttonTextColor;
			this.onScreen = false;
		}
	}

	#loadWorker() {
		if (this.#worker) {
			//this.#cancelIdleShutdown();
			return;
		}

		this.#worker = new Worker(
			new URL('../../../workers/backgammon.worker.js', import.meta.url),
			{
				type: 'module'
			}
		);

		this.#worker.addEventListener('message', (event) => this.#handleMessage(event.data));
		this.#worker.addEventListener('error', (event) => {
			const error =
					event.error ??
					new Error(event.message || 'Metadata worker failed');


			//this.#destroyWorker();
		});
	}

	#handleMessage(msg) {
		// console.debug('AI response:', msg);

		switch (msg.type) {

			case 'move': {
				const { id, result, error } = msg;
				const request = this.#pending.get(id);

				if (!request) return;

				this.#pending.delete(id);

				if (error) {
					request.reject(new Error(error));
				} else {
					request.resolve(result);
				}
			}
			break;
		}
	}

	static colors(color) {
		const whiteColor = '#ddd';
		const blackColor = '#333';

		return color == 'white'
			? {
				whiteCheckerColor: whiteColor,
				blackCheckerColor: blackColor,
				whiteDiceColor: whiteColor,
				blackDiceColor: blackColor,
				whiteDiceDotColor: blackColor,
				blackDiceDotColor: whiteColor
			}
			: {
				whiteCheckerColor: blackColor,
				blackCheckerColor: whiteColor,
				whiteDiceColor: blackColor,
				blackDiceColor: whiteColor,
				whiteDiceDotColor: whiteColor,
				blackDiceDotColor: blackColor
			};
	}
}