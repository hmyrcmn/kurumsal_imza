<script>
  import { onMount } from 'svelte';
  import { fade, slide, scale } from 'svelte/transition';
  import { enhance } from '$app/forms';
  import SearchableSelect from '$lib/SearchableSelect.svelte';

  export let form; // Serverdan gelen cevabı tutar

  // --- 1. AYARLAR & API (ARTIK DİNAMİK) ---
  const API_URL = "http://localhost:1337"; 

// YENİ HALİ:
let config = {
    emailDomain: "",  // ✅ Boş bırak, Strapi'den gelecek
    mapIcon: "",
    mainLogo: "",
    social: {
        web: "",
        facebook: "",
        twitter: "",
        instagram: "",
        youtube: "",
        flickr: ""
    },
    icons: {
        youtube: "",
        facebook: "",
        instagram: "",
        flickr: "",
        twitter: ""
    },
    triggerKeywords: [],
    defaultUnits: []
};
  // --- 2. STATE ---
  let name = "";
  let surname = "";
  let emailPrefix = ""; 
  let extension = "1234";
  
  let jobTitlesList = []; 
  let unitsList = [...config.defaultUnits]; 
  let locationsList = [];
  let triggerKeywords = [...config.triggerKeywords]; // ✅ Ayrı variable

  let selectedTitleId = "";
  let customTitleInput = "";
  let selectedUnitName = "";
  let locationId = ""; 
  let addressText = "";
  let phoneText = "";
  let faxText = "";

  let isEmailEdited = false;
  let showLogin = false;
  let isLoggedIn = false;
  let isLoading = false;
  let copied = false;
  let formIsComplete = false; // ✅ Form validation variable
  let auth = { email: "", password: "", token: "" };
  
  let showNotification = false;
  let notificationMessage = "";
  let notificationType = "success";

  // --- 3. MANTIK VE HESAPLAMALAR ---
  $: selectedTitleObj = jobTitlesList.find(j => j.id == selectedTitleId);
  
  $: displayTitle = (selectedTitleId === 'other') 
      ? customTitleInput 
      : (selectedTitleObj ? `${selectedTitleObj.titleTR}${selectedTitleObj.titleEN ? ' / ' + selectedTitleObj.titleEN : ''}` : "");

	  // DİNAMİK TETİKLEYİCİ: Sadece tam olarak "Başkan" ve "Başkan Yardımcısı" için birim alanı gizle
	$: showUnitSelect = (selectedTitleId === 'other') || 
					(selectedTitleObj && 
						!['Başkan', 'Başkan Yardımcısı'].includes(selectedTitleObj.titleTR));

	// Birim zorunluluğu: Sadece triggerKeywords'teki unvanlar için
	$: isUnitRequired = (selectedTitleId === 'other') || 
					(selectedTitleObj && triggerKeywords && triggerKeywords.length > 0 &&
						triggerKeywords.some(k => {
							const match = selectedTitleObj?.titleTR?.includes(k.trim());
							if (selectedTitleObj && match) {
								// console.log(`✅ "${selectedTitleObj.titleTR}" triggerKeywords'te bulundu: "${k}" - Birim ZORUNLU`);
							}
							return match;
						}));

	$: if (!showUnitSelect && selectedTitleId !== 'other') { 
		selectedUnitName = "";
	}
//   // DİNAMİK TETİKLEYİCİ: "Başkan" ve "Başkan Yardımcısı" için birim alanı gizle
//   $: showUnitSelect = (selectedTitleId === 'other') || (selectedTitleObj && !selectedTitleObj?.titleTR?.includes('Başkan')); 

//   $: if (!showUnitSelect && selectedTitleId !== 'other') {
//       selectedUnitName = "";
//   }



  // --- SENİN KURALLARIN: FORMATLAMA FONKSİYONLARI ---
  const formatNameStandard = (str) => {
    if (!str) return '';
    return str
      .toLocaleLowerCase('tr-TR')
      .split(' ')
      .map(word => word.charAt(0).toLocaleUpperCase('tr-TR') + word.slice(1))
      .join(' ')
      .trim();
  };

  const formatSurnameStandard = (str) => {
    if (!str) return '';
    return str.toLocaleUpperCase('tr-TR').trim();
  };

  function onlyLetters(value) {
  return value
    .replace(/[^a-zA-ZçÇğĞıİöÖşŞüÜ\s]/g, '') // sadece harf + boşluk
    .replace(/\s{2,}/g, ' '); // çift boşlukları tek yap
  }
  function onlyNumbers(value) {
    return value.replace(/[^0-9]/g, '');
  }

  $: formattedName = formatNameStandard(name);
  $: formattedSurname = formatSurnameStandard(surname);

  // --- SENİN KURALLARIN: E-POSTA MANTIĞI ---
  const trToEn = (t) => t?.replace(/ğ/g,"g").replace(/Ğ/g,"G").replace(/ü/g,"u").replace(/Ü/g,"U").replace(/ş/g,"s").replace(/Ş/g,"S").replace(/ı/g,"i").replace(/İ/g,"i").replace(/ö/g,"o").replace(/Ö/g,"O").replace(/ç/g,"c").replace(/Ç/g,"C").replace(/\s+/g,"").toLowerCase() || "";
  
  // Ad-soyad değiştiğinde, otomatik olarak isEmailEdited'i false yap
  // Bu sayede mail her zaman ad-soyaddan otomatik oluşacak
  $: {
    if (name && surname) {
      const cleanName = trToEn(formattedName).toLowerCase().replace(/\s+/g, '');
      const cleanSurname = trToEn(formattedSurname).toLowerCase().replace(/\s+/g, '');
      const autoEmail = `${cleanName}.${cleanSurname}`.replace(/\.{2,}/g, '.');
      
      // Eğer currentEmailPrefix auto-generated email ile eşleşmiyorsa,
      // bu demektir ki user manuel düzenledi. Ama ad-soyad değişince,
      // yine auto-generate et ve isEmailEdited'i false yap
      emailPrefix = autoEmail;
      isEmailEdited = false;
    }
  }

  $: if (emailPrefix) {
    emailPrefix = emailPrefix
      .replace(/@/g, '')          // @ yasak
      .replace(/[^a-z.]/g, '')    // ❌ RAKAM + özel karakter YASAK
      .replace(/\.{2,}/g, '.')    // .. → .
      .replace(/^\./, '')         // başta . olamaz
      .replace(/\.$/, '')         // sonda . olamaz
      .toLowerCase();
  }

  // DİNAMİK DOMAIN: config.emailDomain kullanıyoruz
  $: email = `${emailPrefix}@${config.emailDomain}`;

  // Form validasyonu
  // Not: Birim zorunlu sadece triggerKeywords'teki unvanlar için
  $: {
    formIsComplete = Boolean(
      name.trim() && surname.trim() && emailPrefix.trim() && displayTitle.trim() && phoneText.trim() && locationId &&
      (!isUnitRequired || selectedUnitName.trim()) // Birim zorunlu sadece triggerKeywords'teki unvanlar için
    );
    // Debug log
    // if (selectedTitleObj) {
    //   console.log("DEBUG - isUnitRequired:", isUnitRequired, "selectedUnit:", selectedUnitName, "formComplete:", formIsComplete);
    // }
  }

function handleLocationChange() {
    const loc = locationsList.find(l => l.id == locationId);
    if (loc) {
      // 1. SATIR: Sadece adres bilgisi
      const adressLine = loc.adress || "";

      // 2. SATIR: Posta Kodu + Şehir + Ülke
      // Not: Strapi'den 'postal_code' veya 'postalCode' olarak gelebilir, ikisini de kontrol ediyoruz.
      const pCode = (loc.postal_code || loc.postalCode || "").trim();
      const formattedCity = formatNameStandard(loc.city || "");
      const formattedCountry = formatNameStandard(loc.country || "");

      // Parçaları aralarında sadece boşluk olacak şekilde birleştir
      const secondLine = [pCode, formattedCity, formattedCountry]
        .filter(part => part && part.toString().trim() !== "") // Boş olanları filtrele
        .join(' ') // Sadece boşluk kullan (slash yok)
        .trim();
      
      // addressText değişkenini 1. ve 2. satır arasına \n koyarak birleştir
      addressText = secondLine ? `${adressLine}\n${secondLine}` : adressLine;

      // Diğer sabit bilgiler
      phoneText = loc.fixedPhone || "";
      faxText = loc.fax || "";
    }
  }
  $: mapsUrl = addressText ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressText)}` : '#';

  // --- 4. API & DATA İŞLEMLERİ ---
  const normalize = (data) => {
    if (!data) return null;
    if (Array.isArray(data)) return data.map(normalize);
    if (data.attributes) return { id: data.id, ...data.attributes };
    return data;
  };

  // JWT token'ı localStorage'dan al ve fetch headers'a ekle
	const getAuthHeaders = () => {
	let token = '';
	
	// 1. Önce aktif auth.state'deki token'a bak (en güncel)
	if (auth.token) {
		token = auth.token;
		console.log("✅ Token auth.state'den kullanıldı");
	} 
	// 2. Sonra localStorage'a bak (fallback)
	else if (typeof window !== 'undefined' && window.localStorage) {
		token = localStorage.getItem('strapi_jwt') || '';
		if (token) console.log("✅ Token localStorage'dan kullanıldı");
	}
	
	const headers = { 'Content-Type': 'application/json' };
	if (token) {
		headers['Authorization'] = `Bearer ${token}`;
		console.log("🔐 Authorization header eklendi");
	} else {
		console.warn("❌ Token bulunamadı!");
	}
	return headers;
	};

  // API çağrısı yapan yardımcı fonksiyon (token otomatik eklenir)
  const fetchWithAuth = async (url, options = {}) => {
    const headers = { ...getAuthHeaders(), ...options.headers };
    return fetch(url, { ...options, headers });
  };

  function showNotificationMessage(message, type = "success") {
    notificationMessage = message;
    notificationType = type;
    showNotification = true;
    setTimeout(() => showNotification = false, 3000);
  }

  // *** DÜZELTİLDİ: STRAPI'DEN AYARLARI ÇEKEN FONKSİYON ***
async function fetchGlobalSettings() {
    try {
        const res = await fetch(`${API_URL}/api/signature-setting`);
        
        // Eğer 404 alıyorsak sessizce devam et, varsayılanları bozma
        if (!res.ok) {
            console.warn("Ayarlar bulunamadı (404), varsayılanlar kullanılıyor.");
            return;
        }

        const json = await res.json();
        
        // Strapi v4 ve v5 uyumlu veri okuma
        const data = json.data?.attributes || json.data;

        if (data) {
            // triggerKeywords işleme: JSON object veya virgülle ayrılmış string olabilir
            let processedTriggerKeywords = config.triggerKeywords;
            if (data.triggerKeywords) {
                try {
                    // console.log("📥 Strapi'den gelen triggerKeywords (RAW):", data.triggerKeywords);
                    // Önce JSON olarak parse etmeyi dene
                    if (typeof data.triggerKeywords === 'string' && data.triggerKeywords.startsWith('[')) {
                        processedTriggerKeywords = JSON.parse(data.triggerKeywords);
                        // console.log("✅ JSON parse edildi:", processedTriggerKeywords);
                    } else if (typeof data.triggerKeywords === 'string') {
                        // Virgülle ayrılmış string ise split et
                        processedTriggerKeywords = data.triggerKeywords.split(',').map(k => k.trim()).filter(k => k);
                    } else if (Array.isArray(data.triggerKeywords)) {
                        // Zaten array ise direkt kullan
                        processedTriggerKeywords = data.triggerKeywords;
                    }
                } catch (e) {
                    console.warn("triggerKeywords işleme hatası:", e);
                    processedTriggerKeywords = config.triggerKeywords;
                }
            }

            config = {
                ...config,
                emailDomain: data.emailDomain || config.emailDomain,
                mapIcon: data.mapIconUrl || config.mapIcon,
                
				mainLogo: data.mainLogoUrl || config.mainLogo,
                social: {
                    web: data.webUrl || config.social.web,
                    facebook: data.facebookUrl || config.social.facebook,
                    twitter: data.twitterUrl || config.social.twitter,
                    instagram: data.instagramUrl || config.social.instagram,
                    youtube: data.youtubeUrl || config.social.youtube,
                    flickr: data.flickrUrl || config.social.flickr
                },
				  icons: {
            youtube: data.iconYoutubeUrl || config.icons.youtube,
            facebook: data.iconFacebookUrl || config.icons.facebook,
            instagram: data.iconInstagramUrl || config.icons.instagram,
            flickr: data.iconFlickrUrl || config.icons.flickr,
            twitter: data.iconTwitterUrl || config.icons.twitter
        },
                triggerKeywords: processedTriggerKeywords,
                defaultUnits: data.defaultUnits || config.defaultUnits
            };
            
            // ✅ triggerKeywords variable'ını da güncelleyelim
            triggerKeywords = processedTriggerKeywords;
            console.log("✅ triggerKeywords Strapi'den yüklendi:", triggerKeywords);
            
            if (config.defaultUnits?.length > 0) {
                 unitsList = [...config.defaultUnits];
            }
        }
    } catch (e) {
        console.error("Ayarlar çekilirken teknik hata oluştu.", e);
    }
  }

  function findMatchingUnit(apiUnit, uList) {
    if (!apiUnit) return null;
    let unitNameFromApi = '';
    if (typeof apiUnit === 'object') {
        unitNameFromApi = apiUnit.name || apiUnit.title || apiUnit.unitName || apiUnit.birimAdi || '';
        if (!unitNameFromApi && apiUnit.attributes) unitNameFromApi = apiUnit.attributes.name || '';
        if (!unitNameFromApi && apiUnit.data && apiUnit.data.attributes) unitNameFromApi = apiUnit.data.attributes.name || '';
    } else {
        unitNameFromApi = apiUnit;
    }
    if (!unitNameFromApi) return null;
    const foundUnit = uList.find(unit => unit.toLowerCase().trim() === unitNameFromApi.toLowerCase().trim());
    return foundUnit || null;
  }

	async function handleLogin() {
	if(!auth.email || !auth.password) { 
		showNotificationMessage("Lütfen bilgilerinizi giriniz.", "error"); 
		return; 
	}
	
	isLoading = true;
	try {
		// ✅ RESPONSE'U TANIMLA
		const response = await fetch(`${API_URL}/api/auth/local`, {
		method: 'POST', 
		headers: {'Content-Type': 'application/json'},
		body: JSON.stringify({ 
			identifier: auth.email, 
			password: auth.password 
		})
		});
		
		// ✅ DATA'YI TANIMLA
		const data = await response.json();
		
		if (!response.ok) {
		throw new Error(data.error?.message || "Giriş başarısız");
		}
		
		if(data.jwt) {
		// ✅ HER İKİ YERE DE KAYDET
		auth.token = data.jwt;
		if (typeof localStorage !== 'undefined') {
			localStorage.setItem('strapi_jwt', data.jwt);
			console.log("✅ Token hem auth.state'a hem localStorage'a kaydedildi");
		}
		isLoggedIn = true;
		showLogin = false;
		
		await fetchUserInfo();
		showNotificationMessage("✓ Başarıyla giriş yapıldı!", "success");
		} else {
		throw new Error("Token alınamadı");
		}
	} catch(e) {
		console.error("Login error:", e);
		showNotificationMessage(e.message || "Giriş hatası", "error");
	} finally {
		isLoading = false;
	}
	}

async function fetchUserInfo() {
  console.log("🔧 fetchUserInfo çalıştırılıyor");
  
  // ✅ ÖNCE EN GÜNCEL TOKEN'I KONTROL ET
  if (!auth.token) {
    console.log("🔄 auth.token boş, localStorage kontrol ediliyor");
    if (typeof localStorage !== 'undefined') {
      const savedToken = localStorage.getItem('strapi_jwt');
      if (savedToken) {
        auth.token = savedToken;
        console.log("✅ Token localStorage'dan auth.state'a yüklendi");
      }
    }
  }

  if (!auth.token) {
    console.error("❌ Token yok! Login ekranı gösteriliyor");
    handleLogout();
    showLogin = true;
    showNotificationMessage("⚠️ Lütfen tekrar giriş yapın", "error");
    return;
  }

  isLoading = true;
  try {
    const meRes = await fetchWithAuth(`${API_URL}/api/users/me`);
    
    if (!meRes.ok) {
      const errorData = await meRes.json().catch(() => null);
      console.error("API Error Response:", errorData);
      
      // Token geçersizse
      if (meRes.status === 401 || meRes.status === 403) {
        console.error("Token geçersiz, logout yapılıyor");
        handleLogout();
        throw new Error("Oturum süresi doldu, tekrar giriş yapın");
      }
      
      throw new Error(`API hatası: ${meRes.status}`);
    }
    
    const meData = await meRes.json();
    console.log("✅ Kullanıcı verisi alındı:", meData);
    
    const fullRes = await fetchWithAuth(`${API_URL}/api/users/${meData.id}?populate=*`);
    if (!fullRes.ok) throw new Error("Kullanıcı bilgileri alınamadı");
    
    let user = await fullRes.json();
    name = formatNameStandard(user.name || "");
    surname = formatSurnameStandard(user.surname || "");
    extension = (user.extension || "").replace(/[^0-9]/g, '').slice(0, 5);
    
    if(user.email) { 
      emailPrefix = user.email.split('@')[0]; 
      isEmailEdited = true; 
    }
    
    // Job Title
    if(user.job_title || user.jobTitle) {
      const uJob = user.job_title || user.jobTitle;
      const found = jobTitlesList.find(j => {
        if (typeof uJob === 'object') {
          return j.id === uJob.id || j.id === uJob?.data?.id || j.titleTR === uJob.titleTR || j.titleTR === uJob?.attributes?.titleTR;
        }
        return j.id === uJob;
      });
      if(found) selectedTitleId = found.id;
      else {
        selectedTitleId = "other";
        customTitleInput = (typeof uJob === 'object' ? (uJob.titleTR || uJob?.attributes?.titleTR || uJob.title || '') : uJob) || "";
      }
    }
    
    // Unit
    if(user.unit) {
      const matchedUnit = findMatchingUnit(user.unit, unitsList);
      if (matchedUnit) {
        selectedUnitName = matchedUnit;
      } else {
        let uName = '';
        if (typeof user.unit === 'object') {
          uName = user.unit.name || user.unit?.attributes?.name || user.unit.title || '';
        } else {
          uName = user.unit;
        }
        if (uName && uName.trim() && !unitsList.includes(uName)) {
          unitsList = [...unitsList, uName];
        }
        if (uName && uName.trim()) selectedUnitName = uName;
      }
    }
    
    // Location
    if(user.location) {
      const locObj = typeof user.location === 'object' ? user.location : null;
      const uLocTitle = locObj?.title || locObj?.attributes?.title;
      if (uLocTitle) {
        const foundLoc = locationsList.find(l => l.title === uLocTitle);
        if(foundLoc) {
          locationId = foundLoc.id;
          handleLocationChange();
        }
      }
    }
    
    showNotificationMessage("✓ Bilgileriniz getirildi!", "success");
    
  } catch(e) {
    console.error("❌ fetchUserInfo hatası:", e.message);
    showNotificationMessage("Bilgi alma hatası: " + e.message, "error");
    
    // Token geçersizse logout yap
    if(e.message.includes("Oturum süresi") || 
       e.message.includes("401") || 
       e.message.includes("403")) {
      handleLogout();
    }
  } finally {
    isLoading = false;
  }
}

  function handleGetUserInfo() { isLoggedIn ? fetchUserInfo() : (showLogin = true, showNotificationMessage("Lütfen giriş yapın.", "info")); }

function handleLogout() {
  auth.token = "";
  isLoggedIn = false;
  
  // ✅ HER İKİ YERDEN DE TEMİZLE
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('strapi_jwt');
    console.log("🧹 Token localStorage'dan temizlendi");
  }
  
  // Form verilerini sıfırla
  name = ""; surname = ""; emailPrefix = ""; 
  selectedTitleId = ""; selectedUnitName = ""; 
  addressText = ""; locationId = "";
  
  showNotificationMessage("✅ Çıkış yapıldı", "info");
}

  // --- SERVER LDAP RESPONSE (SENİN KURALLARIN) ---
  $: if (form?.success && form?.isLdap) {
      const u = form.ldapUser;
      name = formatNameStandard(u.name);
      surname = formatSurnameStandard(u.surname);
      console.log("--- [UI] FORM VERİSİ GELDİ ---", form);
      if (u.email.includes('@')) {
          emailPrefix = u.email.split('@')[0];
      } else {
          emailPrefix = u.email;
      }
      isEmailEdited = true;

      if (u.title) {
          const foundTitle = jobTitlesList.find(j => j.titleTR.toLowerCase() === u.title.toLowerCase());
          if (foundTitle) {
              selectedTitleId = foundTitle.id;
          } else {
              selectedTitleId = 'other';
              customTitleInput = u.title;
          }
      }

      if (u.unit) {
          const matchedUnit = findMatchingUnit(u.unit, unitsList);
          if (matchedUnit) {
              selectedUnitName = matchedUnit;
          } else {
              let uName = typeof u.unit === 'object' ? (u.unit.name || u.unit.title || '') : u.unit;
              if (uName && !unitsList.includes(uName)) {
                  unitsList = [...unitsList, uName];
              }
              selectedUnitName = uName;
          }
      }

      if (u.location) {
          const locTitle = typeof u.location === 'object' ? u.location.title : u.location;
          const foundLoc = locationsList.find(l => l.title === locTitle);
          if (foundLoc) { 
              locationId = foundLoc.id;
              handleLocationChange(); 
          }
      }

      if (u.phone) phoneText = u.phone;

      showLogin = false;
      showNotificationMessage("✓ Bilgiler Kurumsal LDAP ile getirildi!", "success");
  }

  $: if (form?.ldapError) {
      showNotificationMessage(form.ldapError, "error");
      isLoading = false;
  }
// 🔧 ACTIVITY LOGGING FUNCTION
async function logSignatureActivity() {
  // 🔍 DEBUG
  console.log('📱 [Frontend] Logging signature activity');
  console.log('📨 Email:', email);
  console.log('👤 Name/Surname:', formattedName, formattedSurname);

  try {
    const logData = {
      email: email,
      emailPrefix: emailPrefix,
      emailDomain: config.emailDomain,
      name: formattedName,
      surname: formattedSurname,
      jobTitle: displayTitle,
      jobTitleId: selectedTitleId !== 'other' ? selectedTitleId : null,  // Add ID for relation
      unit: selectedUnitName,
      unitId: null,  // Will be populated if needed
      location: locationsList.find(l => l.id === locationId)?.title,
      locationId: locationId,  // Add ID for relation
      extension: extension,
      mobilePhone: phoneText,
      copiedToClipboard: true
    };

    console.log('📊 [Frontend] Activity log data:', {
      email: logData.email,
      name: logData.name,
      surname: logData.surname,
      jobTitle: logData.jobTitle,
      unit: logData.unit,
      location: logData.location,
      locationId: logData.locationId
    });

    const response = await fetch(`${API_URL}/api/activity-logs/log-signature`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(logData)
    });

    if (!response.ok) {
      console.error('❌ [Frontend] Activity logging failed:', response.status);
      return false;
    }

    const result = await response.json();
    console.log('✅ [Frontend] Activity logged successfully:', result.data?.id);
    return true;
  } catch (error) {
    console.error('❌ [Frontend] Activity logging error:', error.message);
    // Don't show error to user - logging should not disrupt main flow
    return false;
  }
}

async function copySignature() {
    console.log('📋 [Frontend] copySignature started');
    const color = "#0891b2";
    const webUrlRaw = config.social.web || "www.yee.org.tr";
    const webLink = webUrlRaw.startsWith('http') ? webUrlRaw : 'https://' + webUrlRaw;
    
    let mapsUrlGenerated = '';
    if (addressText) {
        const addressParts = addressText.split('\n');
        mapsUrlGenerated = `https://maps.google.com?q=${encodeURIComponent(addressParts.join(' '))}`;
    }
    
    const signatureHTML = `
<!--[if gte mso 9]><xml><o:OfficeDocumentSettings><o:AllowPNG/><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
<table cellpadding="0" cellspacing="0" border="0" width="480" style="border-collapse:collapse;mso-table-lspace:0pt;mso-table-rspace:0pt;width:480px;table-layout:fixed;margin:0;padding:0;border-spacing:0;background-color:#ffffff;">
    <tbody>
        <tr>
            <td width="100" valign="middle" align="center" style="width:100px;padding:0;margin:0;border-right:2px solid ${color};mso-line-height-rule:exactly;">
                <a href="${webLink}" target="_blank" style="text-decoration:none;"><img src="${config.mainLogo}" width="92" height="130" border="0" alt="Logo" style="display:block;width:92px;height:130px;outline:none;" /></a>
            </td>
            <td width="15" style="width:15px;padding:0;margin:0;line-height:0;font-size:0;">&nbsp;</td>
            <td width="365" valign="top" style="width:365px;padding:0;margin:0;vertical-align:top;mso-line-height-rule:exactly;">
                <table cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;mso-table-lspace:0pt;mso-table-rspace:0pt;border-spacing:0;">
                    <tbody>
                        <tr><td style="padding:0;margin:0;mso-line-height-rule:exactly;line-height:16px;"><span style="font-family:Arial,sans-serif;font-size:14px;font-weight:bold;color:#164e63;">${formattedName || 'Ad'} ${formattedSurname || 'SOYAD'}</span></td></tr>
                        <tr><td style="padding:0;margin:0;mso-line-height-rule:exactly;line-height:14px;"><span style="font-family:Arial,sans-serif;font-size:12px;font-weight:bold;color:${color};">${displayTitle || 'Unvan'}</span></td></tr>
                        ${selectedUnitName ? `<tr><td style="padding:0 0 4px 0;margin:0;mso-line-height-rule:exactly;line-height:12px;"><span style="font-family:Arial,sans-serif;font-size:11px;font-weight:bold;color:#334155;">${selectedUnitName}</span></td></tr>` : '<tr><td height="4" style="font-size:0;line-height:0;">&nbsp;</td></tr>'}

						<tr>
							<td style="padding:4px 0 2px 0;margin:0;border-top:1px solid #e2e8f0;mso-line-height-rule:exactly;">
								<!-- 1. SATIR: Sadece ana adres -->
								<div style="font-family:Arial,sans-serif;font-size:10px;color:#334155;line-height:12px !important;display:block !important;">
									<strong style="color:${color};">Adres:</strong> ${addressText ? addressText.split('\n')[0] : 'Adres'}
								</div>
								
								<!-- 2. SATIR: Şehir/Ülke ve İkon (Yan yana kalması için nowrap zorunlu) -->
								<div style="font-family:Arial,sans-serif;font-size:10px;color:#334155;line-height:14px !important;white-space:nowrap !important;display:block !important;">
									<span style="vertical-align:middle !important;">${addressText ? addressText.split('\n')[1] || '' : ''}</span>
									${addressText ? `
									<img src="${config.mapIcon}" width="10" height="10" border="0" 
										style="display:inline !important; vertical-align:middle !important; margin-left:3px !important; width:10px !important; height:10px !important;" 
										alt="map" />
									` : ''}
								</div>
							</td>
						</tr>                        <tr><td style="padding:2px 0 1px 0;margin:0;mso-line-height-rule:exactly;line-height:12px;"><span style="font-family:Arial,sans-serif;font-size:10px;color:#334155;"><strong style="color:${color};">Tel:</strong> ${phoneText || 'Tel'}${extension ? ' / ' + extension : ''} | <strong style="color:${color};">Faks:</strong> ${faxText || '-'}</span></td></tr>
                        <tr><td style="padding:0 0 6px 0;margin:0;mso-line-height-rule:exactly;line-height:12px;"><span style="font-family:Arial,sans-serif;font-size:10px;color:#334155;"><strong style="color:${color};">Web:</strong> <a href="${webLink}" target="_blank" style="color:${color};text-decoration:none;">${config.social.web}</a> | <strong style="color:${color};">E-Posta:</strong> <a href="mailto:${email}" style="color:${color};text-decoration:none;">${email}</a></span></td></tr>
                        <tr><td style="padding:0;margin:0;line-height:0;"><table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;border-spacing:0;"><tbody><tr>${['facebook', 'twitter', 'instagram', 'youtube', 'flickr'].map(soc => `<td width="18" style="width:18px;padding:0;margin:0;line-height:0;"><a href="${config.social[soc]}" target="_blank"><img src="${config.icons[soc]}" width="14" height="14" border="0" style="display:block;width:14px;height:14px;" /></a></td>`).join('')}</tr></tbody></table></td></tr>
                    </tbody>
                </table>
            </td>
        </tr>
    </tbody>
</table>`.replace(/>\s+</g, '><').replace(/\n/g, '').trim();

    try {
        // 🔧 Panoya kopyala
        const blob = new Blob([signatureHTML], { type: "text/html" });
        const item = new ClipboardItem({ "text/html": blob });
        await navigator.clipboard.write([item]);
        
        console.log('✅ [Frontend] Signature copied to clipboard');
        
        // 🔧 Activity logging (asynchronously, don't wait)
        logSignatureActivity().catch(err => {
          console.error('🔧 [Frontend] Background logging error:', err);
        });
        
        copied = true;
        setTimeout(() => (copied = false), 3000);
        showNotificationMessage("✓ İMZA KOPYALANDI", "success");
    } catch (err) {
        console.error('❌ [Frontend] Copy error:', err.message);
        showNotificationMessage("Kopyalama hatası!", "error");
    }
}
onMount(async () => {
  // localStorage'dan token'ı al
  if (typeof localStorage !== 'undefined') {
    const savedToken = localStorage.getItem('strapi_jwt');
    if (savedToken) {
      auth.token = savedToken;
      isLoggedIn = true;
    }
  }

  try {
    // 1. AYARLARI ÇEK
    await fetchGlobalSettings();
    // console.log("✅ Config yüklendi - triggerKeywords:", config.triggerKeywords, "type:", typeof config.triggerKeywords);

    // 2. TÜM VERİLERİ ÇEK - HER BİRİ İÇİN PAGINATION VE ALFABETİK SIRALAMA
    const timestamp = Date.now();
    let allLocations = [];
    let allJobTitles = [];
    let allUnits = [];

    // --- LOCATIONS İÇİN PAGINATION ---
    try {
      const firstLocPage = await fetch(`${API_URL}/api/locations?pagination[pageSize]=1000&pagination[page]=1&t=${timestamp}`).then(r => r.json());
      const totalPages = firstLocPage.meta?.pagination?.pageCount || 1;
      allLocations = firstLocPage.data || [];
      
      if (totalPages > 1) {
        const locPages = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, i) =>
            fetch(`${API_URL}/api/locations?pagination[pageSize]=1000&pagination[page]=${i + 2}&t=${timestamp}`)
              .then(r => r.json())
              .catch(e => ({ data: [] }))
          )
        );
        locPages.forEach(res => {
          allLocations = [...allLocations, ...(res.data || [])];
        });
      }
    //   console.log("✅ Locations: Toplam", allLocations.length, "kayıt");
    } catch (locError) {
      console.error("Locations hatası:", locError);
    }

    // --- JOBTITLES İÇİN PAGINATION ---
    try {
      const firstJobPage = await fetch(`${API_URL}/api/job-titles?pagination[pageSize]=1000&pagination[page]=1&t=${timestamp}`).then(r => r.json());
      const totalPages = firstJobPage.meta?.pagination?.pageCount || 1;
      allJobTitles = firstJobPage.data || [];
      
      if (totalPages > 1) {
        const jobPages = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, i) =>
            fetch(`${API_URL}/api/job-titles?pagination[pageSize]=1000&pagination[page]=${i + 2}&t=${timestamp}`)
              .then(r => r.json())
              .catch(e => ({ data: [] }))
          )
        );
        jobPages.forEach(res => {
          allJobTitles = [...allJobTitles, ...(res.data || [])];
        });
      }
    //   console.log("✅ Job Titles: Toplam", allJobTitles.length, "kayıt");
    } catch (jobError) {
      console.error("Job Titles hatası:", jobError);
    }

    // --- UNITS İÇİN PAGINATION ---
    try {
      const firstUnitPage = await fetch(`${API_URL}/api/units?pagination[pageSize]=1000&pagination[page]=1&t=${timestamp}`).then(r => r.json());
      const totalPages = firstUnitPage.meta?.pagination?.pageCount || 1;
      allUnits = firstUnitPage.data || [];
      
      if (totalPages > 1) {
        const unitPages = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, i) =>
            fetch(`${API_URL}/api/units?pagination[pageSize]=1000&pagination[page]=${i + 2}&t=${timestamp}`)
              .then(r => r.json())
              .catch(e => ({ data: [] }))
          )
        );
        unitPages.forEach(res => {
          allUnits = [...allUnits, ...(res.data || [])];
        });
      }
    //   console.log("✅ Units: Toplam", allUnits.length, "kayıt");
    } catch (unitError) {
      console.error("Units hatası:", unitError);
    }

    // --- 3. VERİLERİ NORMALİZASYON VE ALFABETİK SIRALAMA ---
    
    // LOCATIONS: title'a göre alfabetik sırala (Türkçe karakter desteği)
    locationsList = normalize(allLocations)
      .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'tr')) || [];
    
    // JOBTITLES: titleTR'ye göre alfabetik sırala
    jobTitlesList = normalize(allJobTitles)
      .sort((a, b) => (a.titleTR || '').localeCompare(b.titleTR || '', 'tr')) || [];
    
    // UNITS: Birim adına göre alfabetik sırala
    const dynamicUnits = normalize(allUnits) || [];
    if (dynamicUnits.length > 0) {
      unitsList = dynamicUnits
        .map(u => u.name || u.title || u.birimAdi)
        .filter(n => n && n.trim())
        .sort((a, b) => a.localeCompare(b, 'tr')) || [];
    } else {
      // Varsayılan birimler de alfabetik sıralı olsun
      unitsList = [...config.defaultUnits].sort((a, b) => a.localeCompare(b, 'tr'));
    }

    console.log("✅ Tüm veriler başarıyla yüklendi ve sıralandı:", {
      locations: locationsList.length,
      jobTitles: jobTitlesList.length,
      units: unitsList.length
    });

    // İlk location'ı seç
    if (locationsList.length > 0) {
      locationId = locationsList[0].id;
      handleLocationChange();
    }

    // Bildirim göster
    if (locationsList.length > 0 || jobTitlesList.length > 0 || unitsList.length > 0) {
      showNotificationMessage("✓ Tüm veriler güncellendi ve alfabetik sıralandı!", "success");
    }
  } catch (e) {
    console.error("❌ Veri yükleme hatası:", e.message);
    showNotificationMessage("Veriler çekilirken hata oluştu: " + e.message, "error");
    
    // Hata durumunda varsayılanları kullan (alfabetik sıralı)
    if (!unitsList.length) {
      unitsList = [...config.defaultUnits].sort((a, b) => a.localeCompare(b, 'tr'));
    }
  }
});

  const glassCard = "bg-white/5 backdrop-blur-[40px] border border-white/10 rounded-xl lg:rounded-2xl shadow-xl overflow-visible";
  const inputStyle = "w-full bg-black/10 border border-white/5 rounded-lg px-3 py-2.5 text-white placeholder-white/20 focus:outline-none focus:bg-black/20 focus:border-cyan-500/30 transition-all duration-300 text-xs lg:text-sm";
  const labelStyle = "text-[9px] lg:text-[10px] font-semibold text-cyan-400/70 uppercase tracking-widest mb-1.5 block";
  const buttonStyle = "bg-gradient-to-r from-cyan-600/90 to-blue-600/90 hover:from-cyan-500 hover:to-blue-500 text-white px-3.5 py-2 rounded-lg text-xs font-medium transition-all duration-300 shadow-lg hover:shadow-xl hover:-translate-y-0.5 border border-white/10";
</script>

<div
	class="min-h-screen w-full bg-gradient-to-br from-gray-900 via-black to-gray-900 font-sans text-white flex items-center justify-center p-2 lg:p-4 relative overflow-hidden"
>
	<!-- BACKGROUND EFFECTS -->
	<div class="fixed inset-0 pointer-events-none">
		<div
			class="absolute top-0 left-0 right-0 h-px bg-gradient-to-r  from-transparent via-cyan-500/20 to-transparent"
		></div>
		<div
			class="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-blue-500/20 to-transparent"
		></div>
		<div
			class="absolute inset-0 opacity-[0.02]"
			style="
      background-image: 
        linear-gradient(to right, #ffffff 1px, transparent 1px),
        linear-gradient(to bottom, #ffffff 1px, transparent 1px);
      background-size: 40px 40px;
    "
		></div>
		<div
			class="absolute top-1/4 left-1/4 w-64 h-64 bg-cyan-500/5 rounded-full blur-3xl animate-pulse-slow"
		></div>
		<div
			class="absolute bottom-1/4 right-1/4 w-64 h-64 bg-blue-500/5 rounded-full blur-3xl animate-pulse-slower"
		></div>
	</div>

	<!-- NOTIFICATION SYSTEM -->
	{#if showNotification}
		<div
			class="fixed top-4 left-1/2 transform -translate-x-1/2 z-[1000] w-full max-w-md px-4"
			in:slide={{ duration: 300, y: -20 }}
			out:fade={{ duration: 300 }}
		>
			<div
				class="
        {notificationType === 'success'
					? 'bg-gradient-to-r from-emerald-900/90 to-emerald-800/90 border-emerald-700/50'
					: notificationType === 'error'
						? 'bg-gradient-to-r from-rose-900/90 to-rose-800/90 border-rose-700/50'
						: 'bg-gradient-to-r from-slate-800/90 to-slate-700/90 border-slate-600/50'}
        backdrop-blur-xl border rounded-xl p-3 shadow-2xl
        flex items-center gap-3 animate-notification-in
      "
			>
				<div class="flex-shrink-0">
					{#if notificationType === 'success'}
						<div class="w-6 h-6 rounded-full bg-emerald-500/20 flex items-center justify-center">
							<span class="text-emerald-400 text-xs font-bold">✓</span>
						</div>
					{:else if notificationType === 'error'}
						<div class="w-6 h-6 rounded-full bg-rose-500/20 flex items-center justify-center">
							<span class="text-rose-400 text-xs font-bold">!</span>
						</div>
					{:else}
						<div class="w-6 h-6 rounded-full bg-slate-500/20 flex items-center justify-center">
							<span class="text-slate-400 text-xs font-bold">i</span>
						</div>
					{/if}
				</div>
				<div class="flex-1">
					<p class="text-xs font-medium">{notificationMessage}</p>
				</div>
				<button
					on:click={() => (showNotification = false)}
					class="flex-shrink-0 text-white/30 hover:text-white transition-colors"
				>
					X
				</button>
			</div>
		</div>
	{/if}

	<!-- HEADER -->
	<div
		class="absolute top-3 lg:top-4 left-0 right-0 px-3 lg:px-6 z-50 flex justify-between items-center"
	>
		<div class="flex items-center gap-2.5">
			<div
				class="w-8 h-8 lg:w-9 lg:h-9 rounded-lg bg-gradient-to-br from-cyan-900/20 to-blue-900/20 backdrop-blur-sm border border-white/5 flex items-center justify-center shadow-lg"
			>
				<img
					src={config.mainLogo}
					alt="Logo"
					class="h-5 lg:h-5.5 w-auto object-contain filter brightness-125"
				/>
			</div>
			<div>
				<h1 class="text-xs lg:text-sm font-light text-white tracking-wider">İMZA OLUŞTURUCU</h1>
				<p class="text-[8px] lg:text-[9px] text-cyan-400/60 font-light tracking-widest">
					YUNUS EMRE ENSTİTÜSÜ
				</p>
			</div>
		</div>

		<div class="flex items-center gap-2">
			{#if isLoggedIn}
				<div class="flex items-center gap-2">
					<div class="text-right hidden md:block">
						<div class="text-xs font-light text-white/90">
							{#if name || surname}
								{formattedName} {formattedSurname}
							{:else if auth.email}
								{auth.email.split('@')[0]}
							{/if}
						</div>
						<div class="text-[8px] text-cyan-400/50 font-light">OTURUM AÇIK</div>
					</div>

					<button
						on:click={handleLogout}
						class="group relative px-2.5 lg:px-3 py-1 lg:py-1.5 rounded-md bg-gradient-to-r from-rose-900/30 to-rose-800/30 hover:from-rose-800 hover:to-rose-700 border border-rose-700/30 hover:border-rose-600/50 text-rose-300 hover:text-white text-xs font-medium transition-all duration-300 flex items-center gap-1.5 shadow-lg hover:shadow-xl"
					>
						<span class="hidden sm:inline">Çıkış</span>
					</button>
				</div>
			{:else}
				<!-- 🔒 ŞİMDİLİK KAPATILDI - GİRİŞ YAP BUTONU
				<button
					on:click={() => (showLogin = true)}
					class="group relative px-2.5 lg:px-3 py-1 lg:py-1.5 rounded-md bg-gradient-to-r from-cyan-900/30 to-blue-900/30 hover:from-cyan-800 hover:to-blue-800 border border-cyan-700/30 hover:border-cyan-600/50 text-cyan-300 hover:text-white text-xs font-medium transition-all duration-300 flex items-center gap-1.5 shadow-lg hover:shadow-xl"
				>
					<span>Giriş</span>
				</button>
				-->
			{/if}
		</div>
	</div>

	<!-- MAIN CONTENT -->
	<div class="w-full max-w-6xl mt-0 lg:mt-2 px-2 lg:px-0">
		<div class="{glassCard} w-full grid grid-cols-1 lg:grid-cols-12">
			<!-- LEFT: FORM PANEL -->
			<div
				class="lg:col-span-5 py-2 px-3 lg:py-4 lg:px-6 border-r border-white/5 bg-gradient-to-b from-white/5 to-transparent"
			>
				<div class="mb-4 lg:mb-6 flex justify-between items-center">
					<div>
						<h2
							class="text-sm lg:text-base font-light text-white tracking-wider mb-1 flex items-center gap-1.5"
						>
							<span class="w-1.5 h-4 bg-gradient-to-b from-cyan-500 to-blue-500 rounded-full"
							></span>
							BİLGİLERİ DÜZENLE
						</h2>
						<p class="text-[10px] text-white/40 font-light">
							Form alanlarını doldurun veya otomatik getirin
						</p>
					</div>

					<!-- 🔒 ŞİMDİLİK KAPATILDI - BİLGİLERİ GETIR BUTONU
					<button
						on:click={handleGetUserInfo}
						class="{buttonStyle} flex items-center gap-2 group relative overflow-hidden text-xs"
						disabled={isLoading}
					>
						{#if isLoading}
							<span>Yükleniyor...</span>
						{:else}
							<span>Bilgilerimi Getir</span>
						{/if}
					</button>
					-->
				</div>

				<div class="space-y-1.5 lg:space-y-2">
					<!-- Name Fields -->
					<div class="grid grid-cols-2 gap-1.5 lg:gap-2">
						<div>
							<label class={labelStyle}>Ad</label>
							<input
								bind:value={name}
								on:input={(e) => {
									name = onlyLetters(e.target.value);
								}}
								class={inputStyle}
								placeholder="Adınız"
							/>
						</div>
						<div>
							<label class={labelStyle}>Soyad</label>
							<input
								bind:value={surname}
								on:input={(e) => {
									surname = onlyLetters(e.target.value);
								}}
								class={inputStyle}
								placeholder="Soyadınız"
							/>
						</div>
					</div>

					<!-- DİNAMİK EMAIL ALANI -->
					<div>
						<label class={labelStyle}>E-Posta Adresi</label>
						<div class="flex items-center group">
							<!-- Sol Taraf: Kullanıcı Adı Girişi -->
							<input
								bind:value={emailPrefix}
								on:input={(e) => {
									// User tarafından manuel değişiklik yapılmışsa işaretle
									const cleanName = trToEn(formattedName).toLowerCase().replace(/\s+/g, '');
									const cleanSurname = trToEn(formattedSurname).toLowerCase().replace(/\s+/g, '');
									const autoGenerated = `${cleanName}.${cleanSurname}`.replace(/\.{2,}/g, '.');

									// Eğer user tarafından girilen değer auto-generated email'den farklıysa
									// ve boş değilse, manuel düzenleme olarak işaretle
									if (e.target.value.trim() && e.target.value !== autoGenerated) {
										isEmailEdited = true;
									} else if (!e.target.value.trim() || e.target.value === autoGenerated) {
										isEmailEdited = false;
									}
								}}
								class="{inputStyle} rounded-r-none border-r-0 text-right pr-1 focus:z-10"
								placeholder="ad.soyad"
							/>

							<!-- Sağ Taraf: Sabit Uzantı (DİNAMİK) -->
							<div
								class="h-[42px] flex items-center bg-white/10 border border-white/5 rounded-r-lg px-3 text-cyan-400 font-mono text-xs lg:text-sm select-none whitespace-nowrap"
							>
								@{config.emailDomain}
							</div>
						</div>
						<p class="text-[9px] text-white/30 mt-1 pl-1">
							* Otomatik olarak ad.soyad şeklinde oluşturulur. İsterseniz düzenleyebilirsiniz.
						</p>
					</div>

					<!-- Title -->
					<div>
						<label class={labelStyle}>Unvan</label>
						<SearchableSelect
							items={[
								...jobTitlesList.map((j) => ({
									id: j.id,
									label: `${j.titleTR}${j.titleEN ? ' / ' + j.titleEN : ''}`
								})),
								{ id: 'other', label: '— Diğer / Manuel Giriş —' }
							]}
							displayValue={displayTitle}
							placeholder="Listeden seçiniz..."
							searchPlaceholder="Unvan ara..."
							on:select={(e) => {
								selectedTitleId = e.detail.value;
								customTitleInput = '';
							}}
						/>
					</div>

					<!-- Custom Title -->
					{#if selectedTitleId === 'other'}
						<div transition:slide>
							<label class={labelStyle}>Unvan Yazınız</label>
							<input
								bind:value={customTitleInput}
								placeholder="Örn: Proje Koordinatörü"
								class="{inputStyle} border-cyan-500/30"
							/>
						</div>
					{/if}

				<!-- Unit Selection -->
				{#if showUnitSelect}
					<div
						transition:slide
						class="rounded-lg bg-gradient-to-r from-cyan-900/5 to-blue-900/5 border {isUnitRequired ? 'border-amber-500/30' : 'border-cyan-500/10'} p-2"
					>
						<label class={labelStyle}>
							Birim {isUnitRequired ? '*' : '(opsiyonel)'}
						</label>
						<SearchableSelect
							items={unitsList}
							displayValue={selectedUnitName}
							placeholder="Seçiniz..."
							searchPlaceholder="Birim ara..."
							containerClass="w-full"
							openDirection="up"
							on:select={(e) => {
								selectedUnitName = e.detail.label;
							}}
						/>
						{#if isUnitRequired && !selectedUnitName.trim()}
							<p class="text-xs text-amber-400 mt-1.5 font-medium">⚠ Bu unvan için birim seçimi zorunludur</p>
						{/if}
					</div>
				{/if}					<!-- Location -->
					<div>
						<label class={labelStyle}>Lokasyon</label>
						<SearchableSelect
							openDirection="up"
							items={locationsList.map((l) => ({
								id: l.id,
								label: l.title
							}))}
							displayValue={locationsList.find((l) => l.id === locationId)?.title || ''}
							placeholder="Seçiniz..."
							searchPlaceholder="Lokasyon ara..."
							on:select={(e) => {
								locationId = e.detail.value;
								handleLocationChange();
							}}
						/>
					</div>

					<!-- Phone & Extension -->
					<div class="grid grid-cols-2 gap-2.5 lg:gap-3">
						<div>
							<label class={labelStyle}>Telefon</label>
							<input bind:value={phoneText} class={inputStyle} placeholder="+90 312 123 45 67" />
						</div>
						<div>
							<label class={labelStyle}>Dahili</label>
							<input
								type="tel"
								bind:value={extension}
								on:input={(e) => {
									extension = e.target.value.replace(/[^0-9]/g, '').slice(0, 5);
								}}
								class={inputStyle}
								placeholder="1234"
								inputmode="numeric"
								pattern="[0-9]*"
								maxlength="5"
							/>
						</div>
					</div>
				</div>
			</div>

			<!-- RIGHT: PREVIEW PANEL -->
			<div
				class="lg:col-span-7 rounded-br-xl rounded-tr-xl  bg-gradient-to-br from-slate-50 to-white flex flex-col items-center justify-center p-3 lg:p-6"
			>
				<div class="w-full max-w-2xl">
					<div class="mb-4 flex items-center justify-between">
						<div>
							<h3 class="text-sm lg:text-base font-light text-slate-800 tracking-wider mb-1">
								İMZA ÖNİZLEME
							</h3>
							<p class="text-xs text-slate-500">Mail istemcilerinde görünecek gerçek hali</p>
						</div>
						<div
							class={`w-8 h-8 rounded-md flex items-center justify-center shadow-lg ${formIsComplete ? 'bg-emerald-500' : 'bg-rose-500'}`}
						>
							<span class="text-white text-xs">{formIsComplete ? '✓' : '!'}</span>
						</div>
					</div>

					<!-- Gerçek İmza Render Alanı -->
					<div
						class="w-full bg-white p-6 rounded-xl shadow-xl border border-slate-200 mb-4 overflow-x-auto flex justify-center"
					>
						<div id="signature-html">
							<table
								cellpadding="0"
								cellspacing="0"
								border="0"
								width="480"
								style="border-collapse:collapse; width:480px; table-layout:fixed; background-color:#ffffff; margin:0; padding:0; border-spacing:0;"
							>
								<tbody>
									<!-- HATA ÇÖZÜMÜ: Buraya tbody eklendi -->
									<tr>
										<!-- SOL: LOGO -->
										<td
											width="100"
											valign="middle"
											align="center"
											style="width:100px; border-right:2px solid #0891b2; padding:0; margin:0; mso-line-height-rule:exactly;"
										>
											<img
												src={config.mainLogo}
												width="92"
												height="130"
												alt="Logo"
												style="display:block; width:92px; height:130px; border:0;"
											/>
										</td>

										<!-- ARA BOŞLUK -->
										<td
											width="15"
											style="width:15px; padding:0; margin:0; line-height:0; font-size:0;"
											>&nbsp;</td
										>

										<!-- SAĞ: İÇERİK -->
										<td
											width="365"
											valign="top"
											style="width:365px; padding:0; margin:0; vertical-align:top; mso-line-height-rule:exactly;"
										>
											<table
												cellpadding="0"
												cellspacing="0"
												border="0"
												width="100%"
												style="border-collapse:collapse; border-spacing:0;"
											>
												<tbody>
													<tr
														><td
															style="padding:0; margin:0; mso-line-height-rule:exactly; line-height:16px;"
															><span
																style="font-family:Arial,sans-serif; font-size:14px; font-weight:bold; color:#164e63;"
																>{formattedName || 'Ad'} {formattedSurname || 'SOYAD'}</span
															></td
														></tr
													>
													<tr
														><td
															style="padding:0; margin:0; mso-line-height-rule:exactly; line-height:14px;"
															><span
																style="font-family:Arial,sans-serif; font-size:12px; font-weight:bold; color:#0891b2;"
																>{displayTitle || 'Unvan'}</span
															></td
														></tr
													>

													{#if selectedUnitName}
														<tr
															><td
																style="padding:0 0 4px 0; margin:0; mso-line-height-rule:exactly; line-height:12px;"
																><span
																	style="font-family:Arial,sans-serif; font-size:11px; font-weight:bold; color:#334155;"
																	>{selectedUnitName}</span
																></td
															></tr
														>
													{:else}
														<tr
															><td
																height="4"
																style="font-size:0; line-height:0; padding:0; margin:0;">&nbsp;</td
															></tr
														>
													{/if}

													<!-- ADRES ALANI -->
													<tr>
														<td
															style="padding:4px 0 2px 0; margin:0; border-top:1px solid #e2e8f0; mso-line-height-rule:exactly; line-height:12px;"
														>
															<span
																style="font-family:Arial,sans-serif; font-size:10px; color:#334155;"
															>
																<strong style="color:#0891b2;">Adres:</strong>
																{addressText ? addressText.split('\n')[0] : 'Adres'}<br />
																<span style="display:inline-block; vertical-align:middle;"
																	>{addressText ? addressText.split('\n')[1] || '' : ''}</span
																>
																{#if addressText}
																	&nbsp;<img
																		src={config.mapIcon}
																		width="10"
																		height="10"
																		style="display:inline-block; vertical-align:middle; margin-left:3px;"
																		alt="M"
																	/>
																{/if}
															</span>
														</td>
													</tr>

													<!-- İLETİŞİM -->
													<tr>
														<td
															style="padding:2px 0 1px 0; margin:0; mso-line-height-rule:exactly; line-height:12px;"
														>
															<span
																style="font-family:Arial,sans-serif; font-size:10px; color:#334155;"
															>
																<strong style="color:#0891b2;">Tel:</strong>
																{phoneText || 'Tel'}{extension ? ' / ' + extension : ''} |
																<strong style="color:#0891b2;">Faks:</strong>
																{faxText || '-'}
															</span>
														</td>
													</tr>
													<tr>
														<td
															style="padding:0 0 6px 0; margin:0; mso-line-height-rule:exactly; line-height:12px;"
														>
															<span
																style="font-family:Arial,sans-serif; font-size:10px; color:#334155;"
															>
																<strong style="color:#0891b2;">Web:</strong>
																<span style="color:#0891b2;">{config.social.web}</span>
																| <strong style="color:#0891b2;">E-Posta:</strong>
																<span style="color:#0891b2;">{email}</span>
															</span>
														</td>
													</tr>
													<tr>
														<td style="padding:0; margin:0; line-height:0;">
															<table
																cellpadding="0"
																cellspacing="0"
																border="0"
																style="border-collapse:collapse; border-spacing:0;"
															>
																<tbody>
																	<tr>
																		{#each ['facebook', 'twitter', 'instagram', 'youtube', 'flickr'] as soc}
																			<td
																				width="18"
																				style="width:18px; padding:0; margin:0; line-height:0;"
																				><img
																					src={config.icons[soc]}
																					width="14"
																					height="14"
																					style="display:block; border:0;"
																					alt="i"
																				/></td
																			>
																		{/each}
																	</tr>
																</tbody>
															</table>
														</td>
													</tr>
												</tbody>
											</table>
										</td>
									</tr>
								</tbody>
							</table>
						</div>
					</div>

					<!-- Kopyala Butonu -->
					<button
						on:click={copySignature}
						class="w-full py-3 bg-gradient-to-r from-slate-900 to-black text-white font-medium rounded-lg shadow-xl hover:shadow-2xl transition-all duration-500 disabled:opacity-50"
						disabled={!formIsComplete}
					>
						{#if copied}
							<span class="text-emerald-400">✓ KOPYALANDI!</span>
						{:else}
							<span>{!formIsComplete ? 'EKSİK BİLGİ VAR' : 'İMZAYI KOPYALA'}</span>
						{/if}
					</button>
				</div>
			</div>
		</div>
	</div>

	<!-- LOGIN MODAL -->
	{#if showLogin}
		<div
			transition:scale={{ duration: 300 }}
			class="fixed inset-0 z-[90] bg-black/60 backdrop-blur-xl flex items-center justify-center p-4"
		>
			<div
				class="bg-gradient-to-br from-gray-900 to-black border border-white/10 rounded-2xl p-6 w-full max-w-sm relative shadow-2xl z-[100]"
			>
				<button
					on:click={() => (showLogin = false)}
					class="absolute top-4 right-4 text-white/30 hover:text-white transition-colors"
				>
					X
				</button>

				<div class="text-center mb-6">
					<h3 class="text-lg font-light text-white tracking-wider mb-1.5">GİRİŞ YAP</h3>
					<p class="text-xs text-white/50 font-light">Bilgilerinizi otomatik getirmek için</p>
				</div>

				<div class="space-y-3">
					<div>
						<label
							class="text-[10px] font-medium text-cyan-400/70 uppercase tracking-widest mb-1.5 block"
							>Kullanıcı Adı</label
						>
						<input
							type="text"
							bind:value={auth.email}
							class="w-full bg-black/30 border border-white/5 rounded-lg px-3 py-2.5 text-white placeholder-white/20 focus:outline-none focus:bg-black/50 focus:border-cyan-500/30 transition-all duration-300 text-sm"
							placeholder="kullanici@yee.org.tr"
						/>
					</div>

					<div>
						<label
							class="text-[10px] font-medium text-cyan-400/70 uppercase tracking-widest mb-1.5 block"
							>Şifre</label
						>
						<input
							type="password"
							bind:value={auth.password}
							class="w-full bg-black/30 border border-white/5 rounded-lg px-3 py-2.5 text-white placeholder-white/20 focus:outline-none focus:bg-black/50 focus:border-cyan-500/30 transition-all duration-300 text-sm"
							placeholder="••••••••"
						/>
					</div>
				</div>

				<button
					on:click={handleLogin}
					disabled={isLoading}
					class="w-full mt-6 py-3 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-medium rounded-lg transition-all duration-300 shadow-xl hover:shadow-2xl hover:-translate-y-0.5 flex items-center justify-center gap-2 text-sm"
				>
					<span>GİRİŞ YAP</span>
				</button>

				<!-- AYRAÇ ÇİZGİSİ -->
				<div class="my-5 flex items-center gap-2 opacity-50">
					<div class="h-px bg-white/20 flex-1"></div>
					<span class="text-[10px] text-white font-light tracking-widest">VEYA</span>
					<div class="h-px bg-white/20 flex-1"></div>
				</div>

				<!-- YENİ LDAP FORMU -->
				<form
					method="POST"
					action="?/ldapLogin"
					use:enhance={() => {
						isLoading = true;
						return async ({ update }) => {
							isLoading = false;
							update();
						};
					}}
				>
					<div class="mb-4 text-center">
						<h4 class="text-xs font-medium text-cyan-400">Kurumsal Giriş (LDAP)</h4>
						<p class="text-[9px] text-white/40">Şirket bilgisayar şifrenizle</p>
					</div>

					<div class="space-y-3">
						<!-- Kullanıcı Adı -->
						<div>
							<input
								type="text"
								name="ldapEmail"
								placeholder="kullanici.adi"
								class="w-full bg-black/30 border border-white/5 rounded-lg px-3 py-2.5 text-white placeholder-white/20 focus:outline-none focus:bg-black/50 focus:border-cyan-500/30 transition-all duration-300 text-sm"
								required
							/>
						</div>

						<!-- Şifre -->
						<div>
							<input
								type="password"
								name="ldapPassword"
								placeholder="Kurumsal Şifre"
								class="w-full bg-black/30 border border-white/5 rounded-lg px-3 py-2.5 text-white placeholder-white/20 focus:outline-none focus:bg-black/50 focus:border-cyan-500/30 transition-all duration-300 text-sm"
								required
							/>
						</div>
					</div>

					<!-- LDAP Butonu -->
					<button
						type="submit"
						disabled={isLoading}
						class="w-full mt-4 py-2.5 bg-gradient-to-r from-slate-700 to-slate-800 hover:from-slate-600 hover:to-slate-700 border border-white/10 text-white font-medium rounded-lg transition-all duration-300 shadow-lg flex items-center justify-center gap-2 text-sm"
					>
						<span>Bilgileri Getir</span>
					</button>
				</form>
			</div>
		</div>
	{/if}
</div>

<style>
  /* ANİMASYONLAR VE STİLLER (AYNEN KORUNDU) */
  @keyframes notification-in {
    0% { opacity: 0; transform: translateY(-20px) scale(0.95); }
    100% { opacity: 1; transform: translateY(0) scale(1); }
  }

  @keyframes pulse-slow {
    0%, 100% { opacity: 0.05; }
    50% { opacity: 0.1; }
  }

  @keyframes pulse-slower {
    0%, 100% { opacity: 0.05; }
    50% { opacity: 0.08; }
  }
  
  @keyframes shimmer {
    0% { background-position: -1000px 0; }
    100% { background-position: 1000px 0; }
  }

  .animate-notification-in {
    animation: notification-in 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  }

  .animate-pulse-slow {
    animation: pulse-slow 4s ease-in-out infinite;
  }

  .animate-pulse-slower {
    animation: pulse-slower 6s ease-in-out infinite;
  }

  .maps-icon {
    transition: all 0.3s ease;
    filter: brightness(0.9);
  }

  .maps-icon:hover {
    transform: scale(1.1);
    filter: brightness(1.2) drop-shadow(0 2px 4px rgba(0, 0, 0, 0.2));
  }

  ::-webkit-scrollbar {
    width: 5px;
    height: 5px;
  }

  ::-webkit-scrollbar-track {
    background: rgba(255, 255, 255, 0.02);
    border-radius: 8px;
  }

  ::-webkit-scrollbar-thumb {
    background: linear-gradient(to bottom, rgba(8, 145, 178, 0.4), rgba(6, 182, 212, 0.4));
    border-radius: 8px;
    transition: background 0.3s ease;
  }

  ::-webkit-scrollbar-thumb:hover {
    background: linear-gradient(to bottom, rgba(8, 145, 178, 0.6), rgba(6, 182, 212, 0.6));
  }

  :global(input:focus),
  :global(select:focus) {
    outline: none;
    box-shadow: 0 0 0 2px rgba(8, 145, 178, 0.1), 0 0 15px rgba(8, 145, 178, 0.2);
  }

  @media (max-width: 1024px) {
    .glass-card { border-radius: 16px !important; }
    .signature-preview { margin-left: 0; transform: none !important; }
    .w-full.max-w-6xl { max-width: 95% !important; margin-top: 70px !important; }
    .lg\:col-span-5, .lg\:col-span-7 { padding: 16px !important; }
  }

  @media (max-width: 768px) {
    .signature-preview :global(table.social-table) { width: auto !important; min-width: 0 !important; display: inline-table !important; }
    .grid.grid-cols-1.lg\:grid-cols-12 { display: flex; flex-direction: column; gap: 0; }
    .lg\:col-span-5 { border-right: none !important; border-bottom: 1px solid rgba(255, 255, 255, 0.05); padding-bottom: 20px !important; }
    .lg\:col-span-5, .lg\:col-span-7 { width: 100%; }
    .signature-preview { transform: none !important; margin: 0 auto !important; overflow-x: visible !important; width: 100% !important; }
    .signature-preview table { font-size: 10px !important; min-width: 100% !important; width: 100% !important; }
    .signature-preview .responsive-logo { width: 95px !important; height: auto !important; }
    .w-full.max-w-6xl { max-width: 98% !important; margin-top: 65px !important; padding: 0 8px !important; }
    .absolute.top-3 { top: 12px !important; padding: 0 12px !important; }
    .grid.grid-cols-2 { grid-template-columns: 1fr 1fr !important; gap: 12px !important; }
    .space-y-3 > * + * { margin-top: 12px !important; }
  }

  @media (max-width: 640px) {
    .signature-preview .responsive-logo { width: 85px !important; }
    .w-full.max-w-6xl { margin-top: 60px !important; }
    .header p { font-size: 7px !important; }
  }

  button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    transform: none !important;
  }

  /* SMOOTH TRANSITIONS */
  * {
    transition: background-color 0.3s ease, border-color 0.3s ease, transform 0.3s ease, opacity 0.3s ease;
  }

  /* KOPYALAMA ANİMASYONU */
  .copied-animation {
    animation: copied-pulse 0.5s ease-in-out;
  }

  @keyframes copied-pulse {
    0% { transform: scale(1); }
    50% { transform: scale(0.98); }
    100% { transform: scale(1); }
  }

</style>
