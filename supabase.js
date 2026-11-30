
window.db = window.supabase.createClient(
    "https://rsqozrwxfwafjeixlkcb.supabase.co",
    "sb_publishable_BINs2U0km61lKArlh2isEg_4ZLzce0D"
);

console.log("Supabase client loaded:", !!window.db);
