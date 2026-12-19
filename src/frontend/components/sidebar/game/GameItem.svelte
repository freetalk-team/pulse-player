<script>

export let item;
export let isSelected;

const games = {

    chess: {
        label: 'Chess',
        icon: 'fa-chess-queen'
    },
    backgammon: {
        label: 'Backgammon',
        icon: 'fa-dice-six'
    }
};


</script>

<div class="group/item item w-full p-2 {isSelected ? 'bg-pulse-white/10 border-pulse-accent' : 'hover:bg-pulse-white/5'}"
    class:border-l-2={isSelected}
>

    <div class="icon">
		<i class="fa-solid {games[item.type].icon}"></i>
	</div>

    <div class="flex flex-col gap-1 w-full">
        <h2 class="font-bold">{games[item.type].label}</h2>
        <span class="text-xs">{item.user.name}</span>
    </div>
</div>