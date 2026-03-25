import * as React from "react";
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export function ApiKeyManager({ onClose }) {
  const [keys, setKeys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");

  const fetchKeys = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/api-keys', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch API keys');
      const data = await res.json();
      
      // The backend returns an array directly, not { keys: [] }
      setKeys(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('[API_KEY] Load Error:', err);
      toast.error('Failed to load API keys');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKeys();
  }, []);

  const createKey = async () => {
    if (!newName.trim()) return toast.error('Enter a name for the key');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/api-keys', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName })
      });
      if (!res.ok) throw new Error('Failed to create API key');
      const data = await res.json();
      
      toast.success('API key created');
      // The backend returns { message, apiKey: { ... } }
      if (data.apiKey) {
          setKeys(prev => [data.apiKey, ...prev]);
      } else {
          fetchKeys();
      }
      setNewName("");
    } catch (err) {
      console.error('[API_KEY] Create Error:', err);
      toast.error('Failed to create API key');
    }
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto bg-slate-950 border-white/10 text-white">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold tracking-tight">API Keys Manager</DialogTitle>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          <Card className="bg-white/5 border-white/10">
            <CardHeader>
              <CardTitle className="text-lg">Create New Key</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2">
                <Input 
                   value={newName} 
                   onChange={(e) => setNewName(e.target.value)} 
                   placeholder="Enter key name (e.g. Mobile App)" 
                   className="bg-black/20 border-white/5 text-white"
                />
                <Button onClick={createKey} className="bg-indigo-600 hover:bg-indigo-700">Create Key</Button>
              </div>

              <div className="mt-8">
                <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest mb-4">Your Active Keys</h4>
                {loading ? (
                  <p className="text-sm text-center py-4">Loading keys...</p>
                ) : keys.length === 0 ? (
                  <p className="text-sm text-center py-4 text-muted-foreground">No active API keys found.</p>
                ) : (
                  <div className="space-y-3">
                    {keys.map(k => (
                      <div key={k._id} className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 transition-all">
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-white">{k.name}</p>
                          <code className="text-[10px] text-muted-foreground font-mono bg-black/20 px-2 py-0.5 rounded uppercase tracking-wider">
                            {k.key}
                          </code>
                        </div>
                        <div className="text-[10px] text-indigo-400 font-medium bg-indigo-400/10 px-2 py-1 rounded">
                           ACTIVE
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  );
}
