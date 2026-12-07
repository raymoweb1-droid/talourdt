(function () {
  const config = window.TALOURDTE_SUPABASE_CONFIG;

  if (!config || !config.url || !config.anonKey) {
    window.TALOURDTE_SUPABASE_ERROR = "Configurez l’URL du projet et la clé anon dans supabase-config.js.";
    window.talourdteSupabaseReady = Promise.resolve(null);
    return;
  }

  window.talourdteSupabaseReady = new Promise((resolve, reject) => {
    function initializeClient() {
      if (!window.supabase || typeof window.supabase.createClient !== "function") {
        const error = new Error("La bibliothèque Supabase n’a pas pu être chargée.");
        window.TALOURDTE_SUPABASE_ERROR = error.message;
        reject(error);
        return;
      }

      try {
        window.talourdteSupabase = window.supabase.createClient(config.url, config.anonKey);
        resolve(window.talourdteSupabase);
      } catch (error) {
        window.TALOURDTE_SUPABASE_ERROR = error.message;
        reject(error);
      }
    }

    const library = document.createElement("script");
    library.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.min.js";
    library.integrity = "sha384-WNkkpSDVun++lc5olg6hk3UJoG6WIndnfdfLtjOTYBJYWqroRMUETn46wGgXAmM5";
    library.crossOrigin = "anonymous";
    library.async = true;
    library.onload = initializeClient;
    library.onerror = () => {
      const error = new Error("Impossible de charger la bibliothèque Supabase.");
      window.TALOURDTE_SUPABASE_ERROR = error.message;
      reject(error);
    };
    document.head.append(library);
  });
})();
