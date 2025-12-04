<script>
  import { onMount, tick } from 'svelte';
  import { fade, fly, slide } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';

  // --- 1. STATE & DEĞİŞKENLER ---
  let name = "", surname = "", title = "", email = "", location = "", extension = "";
  let locationsList = [], jobTitlesList = [];
  let selectedLocationData = null;

  // Ortak Input Stili (CSS @apply yerine JS değişkeni kullanıyoruz - Hata Çözümü)
  const glassInputClass = "w-full px-4 py-3.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder-white/20 focus:outline-none focus:border-cyan-500/50 focus:bg-white/10 focus:ring-1 focus:ring-cyan-500/50 transition-all duration-300 text-sm font-medium tracking-wide shadow-inner";

  // UI Durumları
  let uiState = {
    loading: true,       
    fetchingUser: false, 
    showPreview: false,  
    showLogin: false,    
    emailEdited: false   
  };

  // Auth
  let auth = {
    isLoggedIn: false,
    token: "",
    email: "",
    password: ""
  };

  // Toast Bildirim Sistemi
  let toasts = [];
  const addToast = (msg, type = 'info') => {
    const id = Math.random();
    toasts = [...toasts, { id, msg, type }];
    setTimeout(() => { toasts = toasts.filter(t => t.id !== id); }, 4000);
  };

  // --- 2. YARDIMCI FONKSİYONLAR ---
  const turkishToEnglish = (text) => {
    if (!text) return "";
    const map = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'i': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'Ç': 'c', 'Ğ': 'g', 'İ': 'i', 'Ö': 'o', 'Ş': 's', 'Ü': 'u', ' ': '' };
    return text.split('').map(c => map[c] || c).join('').toLowerCase();
  };

  // --- 3. API İŞLEMLERİ ---
  async function handleLogin() {
    if (!auth.email || !auth.password) return addToast("Lütfen tüm alanları doldurun.", "error");

    try {
      const res = await fetch('http://localhost:1337/api/auth/local', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: auth.email, password: auth.password })
      });
      const data = await res.json();

      if (data.jwt) {
        auth.token = data.jwt;
        auth.isLoggedIn = true;
        uiState.showLogin = false;
        localStorage.setItem('strapi_jwt', data.jwt);
        addToast("Giriş başarılı! Verileriniz çekiliyor...", "success");
        await fetchUserInfo();
      } else {
        addToast("Hatalı e-posta veya şifre.", "error");
      }
    } catch (e) {
      addToast("Sunucuya bağlanılamadı.", "error");
    }
  }

  async function fetchUserInfo() {
    if (!auth.isLoggedIn) { uiState.showLogin = true; return; }
    
    uiState.fetchingUser = true;
    try {
      // Adım 1: ID Al
      const meRes = await fetch('http://localhost:1337/api/users/me', { headers: { Authorization: `Bearer ${auth.token}` }});
      if (!meRes.ok) throw new Error("AuthFail");
      const meData = await meRes.json();

      // Adım 2: Detayları Çek (populate=*)
      const detailRes = await fetch(`http://localhost:1337/api/users/${meData.id}?populate=*`, { headers: { Authorization: `Bearer ${auth.token}` }});
      const userData = await detailRes.json();

      // Formu Doldur
      name = userData.name || "";
      surname = userData.surname || "";
      extension = userData.extension || "";
      
      if (userData.jobTitle) {
        const t = jobTitlesList.find(j => j.id == userData.jobTitle.id || j.documentId === userData.jobTitle.documentId);
        if (t) title = `${t.titleTR} / ${t.titleEN}`;
      }
      if (userData.location) {
        const l = locationsList.find(loc => loc.id == userData.location.id || loc.documentId === userData.location.documentId);
        if (l) location = l.title;
      }

      uiState.emailEdited = false;
      addToast("Bilgileriniz başarıyla getirildi.", "success");
      
      setTimeout(() => generateSignature(), 600);

    } catch (e) {
      if (e.message === "AuthFail") handleLogout();
      else addToast("Veriler alınırken hata oluştu.", "error");
    } finally {
      uiState.fetchingUser = false;
    }
  }

  function handleLogout() {
    auth.token = ""; auth.isLoggedIn = false;
    localStorage.removeItem('strapi_jwt');
    name = ""; surname = ""; title = ""; location = ""; extension = ""; email = "";
    selectedLocationData = null;
    uiState.showPreview = false;
    addToast("Oturum kapatıldı.", "info");
  }

  // --- 4. YAŞAM DÖNGÜSÜ ---
  onMount(async () => {
    try {
      const [locRes, titleRes] = await Promise.all([
        fetch('http://localhost:1337/api/locations'),
        fetch('http://localhost:1337/api/job-titles')
      ]);
      
      const locData = await locRes.json();
      const titleData = await titleRes.json();
      
      locationsList = locData.data || [];
      jobTitlesList = titleData.data || [];

      const token = localStorage.getItem('strapi_jwt');
      if (token) {
        auth.token = token;
        auth.isLoggedIn = true;
      }
    } catch (e) {
      addToast("Sunucu bağlantı hatası.", "error");
    } finally {
      uiState.loading = false;
    }
  });

  // --- 5. REAKTİVİTE ---
  $: if (!uiState.emailEdited && (name || surname)) {
    email = `${turkishToEnglish(name)}.${turkishToEnglish(surname)}@yee.org.tr`;
  }
  $: selectedLocationData = location ? locationsList.find(l => l.title === location) : null;

  // --- 6. AKSİYONLAR ---
  async function generateSignature() {
    if (!name || !surname) return addToast("Lütfen ad ve soyad giriniz.", "warning");
    uiState.showPreview = true;
    await tick();
    document.getElementById('preview-section')?.scrollIntoView({ behavior: 'smooth' });
  }

  function copySignature() {
    const node = document.getElementById('signature-html');
    if (!node) return;
    
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(node);
    selection.removeAllRanges();
    selection.addRange(range);
    document.execCommand('copy');
    selection.removeAllRanges();
    addToast("İmza panoya kopyalandı!", "success");
  }
</script>

<!-- --- HTML & UI --- -->
<div class="min-h-screen bg-[#0f172a] text-slate-200 font-sans selection:bg-cyan-500/30 selection:text-cyan-200 overflow-x-hidden relative">
  
  <!-- BACKGROUND FX -->
  <div class="fixed inset-0 z-0 pointer-events-none">
    <div class="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-purple-900/30 rounded-full blur-[120px] animate-pulse-slow"></div>
    <div class="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-cyan-900/20 rounded-full blur-[120px] animate-pulse-slow delay-1000"></div>
    <div class="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 brightness-100 contrast-150"></div>
  </div>

  <!-- HEADER -->
  <nav class="fixed top-0 w-full z-40 px-6 py-4 flex justify-between items-center backdrop-blur-sm border-b border-white/5 bg-[#0f172a]/50">
    <div class="flex items-center gap-3">
      <div class="w-8 h-8 rounded-lg bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
        <span class="font-bold text-white text-sm">YEE</span>
      </div>
      <span class="font-medium tracking-wide text-white/80 text-sm">İmza Oluşturucu <span class="text-xs text-white/30 bg-white/10 px-2 py-0.5 rounded-full ml-2">v2.0</span></span>
    </div>

    <div>
      {#if auth.isLoggedIn}
        <button on:click={handleLogout} class="text-xs font-semibold text-red-400 hover:bg-red-500/10 px-4 py-2 rounded-full transition-all border border-transparent hover:border-red-500/20">
          Çıkış Yap
        </button>
      {:else}
        <button on:click={() => uiState.showLogin = true} class="text-xs font-bold bg-white text-slate-900 px-5 py-2 rounded-full hover:scale-105 transition-transform shadow-lg shadow-white/10">
          Giriş Yap
        </button>
      {/if}
    </div>
  </nav>

  <!-- MAIN CONTENT -->
  <main class="relative z-10 pt-28 pb-20 px-4 max-w-6xl mx-auto flex flex-col gap-8">
    
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
      
      <!-- LEFT: INFO CARD -->
      <div class="lg:col-span-4 flex flex-col gap-6">
        <div class="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-8 relative overflow-hidden group">
          <div class="absolute inset-0 bg-gradient-to-br from-cyan-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
          
          <h1 class="text-3xl font-bold text-white mb-2 leading-tight">Kurumsal <br/> <span class="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-400">Dijital Kimlik</span></h1>
          <p class="text-slate-400 text-sm leading-relaxed mb-8">
            Yunus Emre Enstitüsü kurumsal standartlarına uygun e-posta imzanızı saniyeler içinde oluşturun.
          </p>

          {#if auth.isLoggedIn}
            <div class="p-4 rounded-2xl bg-cyan-950/30 border border-cyan-500/20 flex items-center gap-4">
              <div class="w-10 h-10 rounded-full bg-cyan-500/20 flex items-center justify-center text-cyan-400 font-bold text-lg">
                {name ? name[0] : 'U'}
              </div>
              <div>
                <div class="text-xs text-cyan-200/50 uppercase font-bold">Hoşgeldiniz</div>
                <div class="text-white font-medium">{name} {surname}</div>
              </div>
            </div>
            <button on:click={fetchUserInfo} disabled={uiState.fetchingUser} class="mt-4 w-full py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 transition-all flex items-center justify-center gap-2 text-sm font-semibold text-white">
              {#if uiState.fetchingUser}
                <svg class="animate-spin h-4 w-4 text-cyan-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                Veriler Güncelleniyor...
              {:else}
                🔄 Bilgilerimi Yenile
              {/if}
            </button>
          {:else}
            <div class="p-4 rounded-2xl bg-yellow-500/10 border border-yellow-500/20">
              <p class="text-yellow-200/80 text-xs">
                🔒 Otomatik veri çekmek için lütfen sağ üstten veya aşağıdaki butondan giriş yapınız.
              </p>
            </div>
            <button on:click={() => uiState.showLogin = true} class="mt-4 w-full py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-sm shadow-lg shadow-cyan-900/50 transition-all">
              Personel Girişi Yap
            </button>
          {/if}
        </div>
      </div>

      <!-- RIGHT: FORM CARD -->
      <div class="lg:col-span-8">
        <div class="bg-white/[0.03] backdrop-blur-2xl border border-white/10 rounded-3xl p-8 lg:p-10 shadow-2xl">
          
          <div class="flex items-center justify-between mb-8">
            <h2 class="text-xl font-semibold text-white">Personel Bilgileri</h2>
            {#if uiState.loading}
              <div class="h-2 w-24 bg-white/10 rounded animate-pulse"></div>
            {/if}
          </div>

          <!-- INPUT GRID -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div class="group">
              <label class="block text-xs font-bold text-slate-400 uppercase mb-2 ml-1">Ad</label>
              <input type="text" bind:value={name} class={glassInputClass} placeholder="Adınız" />
            </div>
            <div class="group">
              <label class="block text-xs font-bold text-slate-400 uppercase mb-2 ml-1">Soyad</label>
              <input type="text" bind:value={surname} class={glassInputClass} placeholder="Soyadınız" />
            </div>
            <div class="md:col-span-2 group">
              <label class="block text-xs font-bold text-slate-400 uppercase mb-2 ml-1">Unvan</label>
              <div class="relative">
                <select bind:value={title} class="{glassInputClass} appearance-none cursor-pointer">
                  <option value="" class="bg-slate-800 text-slate-400">Seçiniz...</option>
                  {#each jobTitlesList as job}
                    <option value="{job.titleTR} / {job.titleEN}" class="bg-slate-800">{job.titleTR} / {job.titleEN}</option>
                  {/each}
                </select>
                <div class="absolute right-4 top-1/2 -translate-y-1/2 text-white/20 pointer-events-none">▼</div>
              </div>
            </div>
            <div class="md:col-span-2 group">
              <label class="block text-xs font-bold text-slate-400 uppercase mb-2 ml-1">E-Posta</label>
              <input type="email" bind:value={email} on:input={() => uiState.emailEdited = true} class={glassInputClass} placeholder="...@yee.org.tr" />
            </div>
            <div class="group">
              <label class="block text-xs font-bold text-slate-400 uppercase mb-2 ml-1">Lokasyon</label>
              <div class="relative">
                <select bind:value={location} class="{glassInputClass} appearance-none cursor-pointer">
                  <option value="" class="bg-slate-800 text-slate-400">Seçiniz...</option>
                  {#each locationsList as loc}
                    <option value={loc.title} class="bg-slate-800">{loc.title}</option>
                  {/each}
                </select>
                <div class="absolute right-4 top-1/2 -translate-y-1/2 text-white/20 pointer-events-none">▼</div>
              </div>
            </div>
            <div class="group">
              <label class="block text-xs font-bold text-slate-400 uppercase mb-2 ml-1">Dahili No</label>
              <input type="text" bind:value={extension} class={glassInputClass} placeholder="Örn: 1123" />
            </div>
          </div>

          <div class="mt-10 flex justify-end border-t border-white/5 pt-6">
            <button on:click={generateSignature} class="px-8 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-bold shadow-lg shadow-cyan-500/25 transform hover:-translate-y-1 transition-all active:scale-95">
              İmza Oluştur ✨
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- PREVIEW AREA -->
    {#if uiState.showPreview}
      <div id="preview-section" transition:slide={{ duration: 600, easing: cubicOut }} class="w-full">
        <div class="bg-white rounded-3xl overflow-hidden shadow-[0_0_50px_rgba(0,0,0,0.3)] border-4 border-white/10">
          <div class="bg-gray-100 px-6 py-4 border-b border-gray-200 flex justify-between items-center">
            <div class="flex gap-2">
              <div class="w-3 h-3 rounded-full bg-red-400"></div>
              <div class="w-3 h-3 rounded-full bg-yellow-400"></div>
              <div class="w-3 h-3 rounded-full bg-green-400"></div>
            </div>
            <span class="text-xs font-bold text-gray-400 uppercase tracking-widest">Önizleme</span>
          </div>

          <div class="p-12 overflow-x-auto flex justify-center bg-white" id="signature-html">
            <table cellpadding="0" cellspacing="0" border="0" style="font-family: 'Segoe UI', Arial, sans-serif; color: #333; line-height: 1.4; min-width: 500px;">
              <tbody>

                
                <tr>
                  <td valign="top" style="padding-right: 20px; width: 120px;">
                    <img src="\imza_01_yeni.png" alt="YEE" width="100" style="display: block; width: 100px; height: auto;" />
                  </td>
                  <td valign="top" style="border-left: 2px solid #0891b2; width: 0;"></td>
                  <td valign="top" style="padding-left: 20px;">
                    <div style="font-size: 18px; font-weight: 700; color: #155e75; margin-bottom: 2px;">
                      {name} <span style="text-transform: uppercase;">{surname}</span>
                    </div>
                    <div style="font-size: 13px; color: #64748b; font-style: italic; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 1px solid #e2e8f0; display: inline-block; min-width: 200px;">
                      {title}
                    </div
                    <div style="font-size: 12px; color: #334155; line-height: 1.6;">
                      <div style="margin-bottom: 4px;">
                        <span style="color: #0891b2; font-weight: 700;">A:</span> 
                        {selectedLocationData ? selectedLocationData.adress : 'Adres bilgisi seçilmedi'} 
                        {#if selectedLocationData?.mapLink}
                          <a href={selectedLocationData.mapLink} target="_blank" style="text-decoration: none; margin-left: 4px;">📍</a>
                        {/if}
                      </div>
                      <div style="margin-bottom: 4px;">
                        <span style="color: #0891b2; font-weight: 700;">T:</span> 
                        {selectedLocationData ? selectedLocationData.fixedPhone : '...'} 
                        {#if extension} <span style="color: #94a3b8;">/</span> {extension} {/if}
                        {#if selectedLocationData?.fax}
                           &nbsp;<span style="color: #cbd5e1;">|</span>&nbsp; 
                           <span style="color: #0891b2; font-weight: 700;">F:</span> {selectedLocationData.fax}
                        {/if}
                      </div>
                      <div style="margin-bottom: 12px;">
                        <span style="color: #0891b2; font-weight: 700;">W:</span> <a href="https://yee.org.tr" style="color: #475569; text-decoration: none;">yee.org.tr</a>
                        &nbsp;<span style="color: #cbd5e1;">|</span>&nbsp;
                        <span style="color: #0891b2; font-weight: 700;">E:</span> <a href="mailto:{email}" style="color: #475569; text-decoration: none;">{email}</a>
                      </div>
                      <div style="padding-top: 8px; border-top: 1px solid #f1f5f9;">
                         <a href="https://facebook.com/yeeorgtr" style="text-decoration: none; margin-right: 8px;"><img src="https://cdn-icons-png.flaticon.com/32/145/145802.png" width="16" height="16" alt="FB"></a>
                         <a href="https://twitter.com/yeeorgtr" style="text-decoration: none; margin-right: 8px;"><img src="https://cdn-icons-png.flaticon.com/32/5969/5969020.png" width="16" height="16" alt="X"></a>
                         <a href="https://instagram.com/yeeorgtr" style="text-decoration: none; margin-right: 8px;"><img src="https://cdn-icons-png.flaticon.com/32/3955/3955024.png" width="16" height="16" alt="IG"></a>
                         <a href="https://youtube.com/user/yunusemreenstitusu" style="text-decoration: none;"><img src="https://cdn-icons-png.flaticon.com/32/1384/1384060.png" width="16" height="16" alt="YT"></a>
                      </div>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="bg-gray-50 p-6 flex justify-between items-center border-t border-gray-200">
             <button on:click={() => uiState.showPreview = false} class="text-sm text-gray-500 hover:text-gray-800 font-medium px-4">Kapat</button>
             <button on:click={copySignature} class="bg-[#1e293b] hover:bg-black text-white px-8 py-3 rounded-xl font-bold flex items-center gap-2 shadow-xl hover:shadow-2xl transition-all active:scale-95">
               İmzayı Kopyala
             </button>
          </div>
        </div>
      </div>
    {/if}
  </main>

  <!-- LOGIN MODAL -->
  {#if uiState.showLogin}
    <div transition:fade class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black/60 backdrop-blur-sm" on:click={() => uiState.showLogin = false}></div>
      <div class="relative bg-[#0f172a] border border-white/10 w-full max-w-md p-8 rounded-3xl shadow-2xl">
        <button on:click={() => uiState.showLogin = false} class="absolute top-4 right-4 text-white/30 hover:text-white">✕</button>
        <h3 class="text-2xl font-bold text-white mb-2">Kurumsal Giriş</h3>
        <p class="text-slate-400 text-sm mb-6">Devam etmek için hesap bilgilerinizi giriniz.</p>
        <div class="space-y-4">
          <div class="space-y-1">
            <label class="text-xs font-bold text-cyan-500 uppercase">Kullanıcı Adı / E-Posta</label>
            <input type="text" bind:value={auth.email} class={glassInputClass} />
          </div>
          <div class="space-y-1">
            <label class="text-xs font-bold text-cyan-500 uppercase">Şifre</label>
            <input type="password" bind:value={auth.password} on:keydown={(e) => e.key === 'Enter' && handleLogin()} class={glassInputClass} />
          </div>
          <button on:click={handleLogin} class="w-full bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold py-3.5 rounded-xl shadow-lg mt-2">
            Giriş Yap
          </button>
        </div>
      </div>
    </div>
  {/if}

  <!-- TOAST NOTIFICATIONS -->
  <div class="fixed top-24 right-6 z-[60] flex flex-col gap-3">
    {#each toasts as toast (toast.id)}
      <div transition:fly={{ x: 50 }} class="flex items-center gap-3 px-5 py-3 rounded-xl shadow-2xl backdrop-blur-md border border-white/10 text-sm font-medium
           {toast.type === 'error' ? 'bg-red-500/90 text-white' : 
            toast.type === 'success' ? 'bg-emerald-500/90 text-white' : 
            'bg-slate-800/90 text-white'}">
         {#if toast.type === 'success'}✓{:else if toast.type === 'error'}✕{:else}ℹ{/if}
         {toast.msg}
      </div>
    {/each}
  </div>

</div>

<style>
  :global(body) { margin: 0; background-color: #0f172a; }
  
  /* Animasyonlar */
  @keyframes pulse-slow {
    0%, 100% { transform: scale(1); opacity: 0.3; }
    50% { transform: scale(1.1); opacity: 0.4; }
  }
  .animate-pulse-slow { animation: pulse-slow 8s infinite ease-in-out; }
</style>