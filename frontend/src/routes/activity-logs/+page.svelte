<script>
  import { onMount } from 'svelte';
  import { fade, slide } from 'svelte/transition';

  let activityLogs = [];
  let loading = false;
  let error = null;
  let filterAction = '';
  let filterUser = '';
  let pageNumber = 1;
  let pageSize = 20;
  let totalCount = 0;

  const API_URL = "http://localhost:1337";

  onMount(async () => {
    await fetchActivityLogs();
  });

  async function fetchActivityLogs() {
    loading = true;
    error = null;

    try {
      let url = `${API_URL}/api/activity-logs?pagination[page]=${pageNumber}&pagination[pageSize]=${pageSize}`;
      
      if (filterAction) {
        url += `&filters[action][$contains]=${filterAction}`;
      }
      
      if (filterUser) {
        url += `&filters[userEmail][$contains]=${filterUser}`;
      }

      url += '&sort=timestamp:desc';

      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error('Activity log alınamadı');
      }

      const data = await response.json();
      activityLogs = data.data || [];
      totalCount = data.meta?.pagination?.total || 0;
    } catch (err) {
      error = err.message;
      console.error('Activity Log Hatası:', err);
    } finally {
      loading = false;
    }
  }

  function handleFilterChange() {
    pageNumber = 1;
    fetchActivityLogs();
  }

  function clearFilters() {
    filterAction = '';
    filterUser = '';
    pageNumber = 1;
    fetchActivityLogs();
  }

  function getActionColor(action) {
    if (action.includes('OLUSTUR')) return 'bg-green-100 text-green-800';
    if (action.includes('GUNCELLE')) return 'bg-blue-100 text-blue-800';
    if (action.includes('SILINDI')) return 'bg-red-100 text-red-800';
    if (action.includes('HATA')) return 'bg-red-100 text-red-800';
    return 'bg-gray-100 text-gray-800';
  }

  function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString('tr-TR');
  }
</script>

<div class="min-h-screen bg-gray-50 p-6">
  <div class="max-w-7xl mx-auto">
    <div class="mb-8">
      <h1 class="text-4xl font-bold text-gray-900 mb-2">Activity Log</h1>
      <p class="text-gray-600">Sistem üzerinde yapılan tüm işlemlerin kaydı</p>
    </div>

    <!-- Filters -->
    <div class="bg-white rounded-lg shadow p-6 mb-6">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label for="filterAction" class="block text-sm font-medium text-gray-700 mb-2">
            İşlem Türü
          </label>
          <input
            id="filterAction"
            type="text"
            bind:value={filterAction}
            on:change={handleFilterChange}
            placeholder="Örn: IMZA_OLUSTURULDU"
            class="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        <div>
          <label for="filterUser" class="block text-sm font-medium text-gray-700 mb-2">
            Kullanıcı (E-mail)
          </label>
          <input
            id="filterUser"
            type="text"
            bind:value={filterUser}
            on:change={handleFilterChange}
            placeholder="Örn: user@example.com"
            class="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        <div class="flex items-end">
          <button
            on:click={clearFilters}
            class="w-full px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition font-medium"
          >
            Filtreleri Temizle
          </button>
        </div>
      </div>
    </div>

    <!-- Loading state -->
    {#if loading}
      <div class="text-center py-8">
        <p class="text-gray-600">Yükleniyor...</p>
      </div>
    {/if}

    <!-- Error message -->
    {#if error}
      <div class="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-6" role="alert">
        <p class="font-bold">Hata</p>
        <p>{error}</p>
      </div>
    {/if}

    <!-- Activity Logs Table -->
    {#if !loading && activityLogs.length > 0}
      <div class="bg-white rounded-lg shadow overflow-hidden" in:fade>
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead class="bg-gray-100 border-b border-gray-200">
              <tr>
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">Zaman</th>
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">İşlem</th>
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">Kullanıcı</th>
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">E-mail</th>
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">Açıklama</th>
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">İP Adresi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-200">
              {#each activityLogs as log (log.id)}
                <tr class="hover:bg-gray-50 transition" in:slide>
                  <td class="px-6 py-4 text-sm text-gray-600 whitespace-nowrap">
                    {formatDate(log.timestamp)}
                  </td>
                  <td class="px-6 py-4 text-sm">
                    <span class="px-3 py-1 rounded-full text-xs font-semibold {getActionColor(log.action)}">
                      {log.action}
                    </span>
                  </td>
                  <td class="px-6 py-4 text-sm text-gray-900">
                    {log.userName || 'N/A'}
                  </td>
                  <td class="px-6 py-4 text-sm text-gray-600">
                    {log.userEmail || 'N/A'}
                  </td>
                  <td class="px-6 py-4 text-sm text-gray-600">
                    {log.description}
                  </td>
                  <td class="px-6 py-4 text-sm text-gray-600">
                    {log.ipAddress || 'N/A'}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>

        <!-- Pagination Info -->
        <div class="bg-gray-50 px-6 py-4 border-t border-gray-200">
          <p class="text-sm text-gray-600">
            Toplam <span class="font-semibold">{totalCount}</span> log kayıdı bulunmaktadır.
          </p>
        </div>
      </div>
    {/if}

    <!-- Empty State -->
    {#if !loading && activityLogs.length === 0 && !error}
      <div class="bg-white rounded-lg shadow p-12 text-center">
        <p class="text-gray-600 text-lg">Hiç activity log kaydı bulunamadı.</p>
      </div>
    {/if}
  </div>
</div>

<style>
  :global(body) {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  }
</style>
