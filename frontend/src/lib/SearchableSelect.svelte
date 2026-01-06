<script>
  import { createEventDispatcher } from 'svelte';
  import { slide } from 'svelte/transition';

  export let items = [];
  export let displayValue = '';
  export let placeholder = 'Seçiniz...';
  export let searchPlaceholder = 'Ara...';
  export let label = '';
  export let containerClass = '';

  // ✅ NEW: dropdown yönü
  // "down" | "up" | "auto"
  export let openDirection = 'down';

  const dispatch = createEventDispatcher();

  let isOpen = false;
  let searchValue = '';
  let selectedIndex = -1;
  let inputElement;

  // ✅ NEW: yön hesaplamak için root
  let rootEl;
  let openUp = false;

  // String yada Object olabilen items'i normalize et
  $: normalizedItems = items.map((item, idx) => {
    if (typeof item === 'string') {
      return { id: idx, label: item };
    }
    return item;
  });

  // Arama filtresi: yazılan metinle eşleşenleri göster
  $: filteredItems =
    searchValue.trim() === ''
      ? normalizedItems
      : normalizedItems.filter(item =>
          item.label.toLowerCase().includes(searchValue.toLowerCase())
        );

  // ✅ NEW: auto için alan ölçümü
  function decideDirection() {
    if (openDirection === 'up') {
      openUp = true;
      return;
    }
    if (openDirection === 'down') {
      openUp = false;
      return;
    }

    // auto
    const r = rootEl?.getBoundingClientRect();
    if (!r) {
      openUp = false;
      return;
    }
    const spaceBelow = window.innerHeight - r.bottom;
    const estimatedMenuHeight = 320; // ihtiyaca göre ufak ayarlanabilir
    openUp = spaceBelow < estimatedMenuHeight;
  }

  function onViewportChange() {
    if (isOpen && openDirection === 'auto') decideDirection();
  }

  function openDropdown() {
    isOpen = true;
    searchValue = '';
    selectedIndex = -1;

    // ✅ NEW
    decideDirection();
    if (openDirection === 'auto') {
      window.addEventListener('resize', onViewportChange);
      window.addEventListener('scroll', onViewportChange, true);
    }

    setTimeout(() => inputElement?.focus(), 0);
  }

  function closeDropdown() {
    isOpen = false;
    searchValue = '';
    selectedIndex = -1;

    // ✅ NEW
    window.removeEventListener('resize', onViewportChange);
    window.removeEventListener('scroll', onViewportChange, true);
  }

  function selectItem(item) {
    dispatch('select', {
      value: item.id,
      label: item.label
    });
    closeDropdown();
  }

  function handleKeydown(e) {
    if (!isOpen) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        openDropdown();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        selectedIndex = Math.min(selectedIndex + 1, filteredItems.length - 1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        selectedIndex = Math.max(selectedIndex - 1, -1);
        break;
      case 'Enter':
        e.preventDefault();
        if (selectedIndex >= 0 && filteredItems[selectedIndex]) {
          selectItem(filteredItems[selectedIndex]);
        }
        break;
      case 'Escape':
        e.preventDefault();
        closeDropdown();
        break;
    }
  }

  function handleClickOutside(e) {
    if (isOpen && !e.target.closest('.searchable-select-container')) {
      closeDropdown();
    }
  }
</script>

<svelte:window on:click={handleClickOutside} />

<div class="searchable-select-container {containerClass}">
  {#if label}
    <label
      for="search-input-{Math.random()}"
      class="text-[9px] lg:text-[10px] font-semibold text-cyan-400/70 uppercase tracking-widest mb-1.5 block"
    >
      {label}
    </label>
  {/if}

  <!-- ✅ NEW: bind:this -->
  <div class="relative" bind:this={rootEl}>
    <!-- Display Button / Input -->
    <button
      type="button"
      on:click={openDropdown}
      class="w-full text-left bg-black/10 border border-white/5 rounded-lg px-3 py-2.5 text-white placeholder-white/20 focus:outline-none focus:bg-black/20 focus:border-cyan-500/30 transition-all duration-300 text-xs lg:text-sm flex items-center justify-between"
    >
      <span class={displayValue ? 'text-white' : 'text-white/40'}>
        {displayValue || placeholder}
      </span>
      <svg
        class="w-4 h-4 text-white/40 transition-transform duration-300 {isOpen ? 'rotate-180' : ''}"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
      
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 14l-7 7m0 0l-7-7m7 7V3" />
      </svg>
    </button>

    <!-- Dropdown -->
    {#if isOpen}
      <div
        class="absolute left-0 right-0 bg-gradient-to-b from-slate-800 to-slate-900 border border-white/20 rounded-lg shadow-2xl z-[999] overflow-visible w-full
          {openUp ? 'bottom-full mb-2' : 'top-full mt-2'}"
        transition:slide={{ duration: 150 }}
        role="listbox"
      >
        <!-- Search Input -->
        <div class="p-2 border-b border-white/5 bg-black/20">
          <input
            bind:this={inputElement}
            bind:value={searchValue}
            on:keydown={handleKeydown}
            type="text"
            placeholder={searchPlaceholder}
            class="w-full bg-black/10 border border-white/5 rounded px-2.5 py-1.5 text-white placeholder-white/30 text-xs focus:outline-none focus:bg-black/20 focus:border-cyan-500/30 transition-all"
            aria-label="Ara"
          />
        </div>

        <!-- Items List -->
        <ul class="max-h-56 overflow-y-auto" role="listbox">
          {#if filteredItems.length > 0}
            {#each filteredItems as item, index (item.id)}
              <li
                role="option"
                class="px-4 py-2.5 text-sm cursor-pointer transition-all duration-150 break-words whitespace-normal
                  {index === selectedIndex
                    ? 'bg-gradient-to-r from-cyan-600/50 to-blue-600/50 text-white font-medium'
                    : 'text-white/90 hover:bg-white/10 hover:text-white'}"
                on:click={() => selectItem(item)}
                on:keydown={(e) => {
                  if (e.key === 'Enter') selectItem(item);
                }}
                aria-selected={index === selectedIndex}
              >
                {item.label}
              </li>
            {/each}
          {:else}
            <li class="px-4 py-8 text-center text-sm text-white/50">
              Sonuç bulunamadı
            </li>
          {/if}
        </ul>
      </div>
    {/if}
  </div>
</div>

<style>
  ::-webkit-scrollbar {
    width: 6px;
  }
  ::-webkit-scrollbar-track {
    background: transparent;
  }
  ::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.1);
    border-radius: 3px;
  }
  ::-webkit-scrollbar-thumb:hover {
    background: rgba(255, 255, 255, 0.2);
  }
</style>
