<script>
  // Svelte 5 Props using the $props() rune
  let { 
    options = [], 
    group = $bindable(), 
    name = 'radio-group' 
  } = $props();
</script>

<div class="grid grid-cols-2 gap-3 w-full">
  {#each options as option}
    <label 
      class="flex flex-col items-center justify-center p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 select-none text-center bg-pulse-white/5
      {group === option.value 
        ? 'border-pulse-accent/80 bg-pulse-white/10 text-pulse-accent shadow-sm' 
        : 'border-pulse-white/30 text-slate-600 hover:border-slate-300/50 hover:bg-slate-50/20'}"
    >
      <!-- Hidden native input to keep form behavior/accessibility intact -->
      <input 
        type="radio" 
        {name} 
        value={option.value} 
        bind:group={group} 
        class="sr-only" 
      />

      <!-- FontAwesome Icon (Conditional) -->
      {#if option.icon}
        <i class="{option.icon} text-xl mb-2 transition-transform duration-200 {group === option.value ? 'scale-110 text-pulse-accent' : 'text-slate-400'}"></i>
      {/if}

      <!-- Label Text -->
      <span class="text-sm font-semibold">{option.label}</span>
    </label>
  {/each}
</div>
