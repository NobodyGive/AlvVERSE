// Supabase Configuration
// Replace these with your actual Supabase credentials
const SUPABASE_URL = 'https://okumswphgekymmgqbxwf.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rdW1zd3BoZ2VreW1tZ3FieHdmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQyNTQ3MjksImV4cCI6MjA3OTgzMDcyOX0.mmKJB7UPuJtChIFBYlDFMHLp9LnmfygZ64FgGEui_Pc';

// Initialize Supabase client
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

