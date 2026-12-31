"use client";

import { useMutation } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { FormField } from "@/components/app/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { AiError, listModels, PROVIDER_LABELS } from "@/lib/ai";
import { AI_PROVIDERS, useAiKey, type AiProvider } from "@/stores/ai-key";

export function AiSettings() {
  const { saved, save, clear } = useAiKey();
  useEffect(() => void useAiKey.persist.rehydrate(), []);
  return saved ? (
    <div className="flex flex-col items-start gap-5">
      <p className="text-lg">
        Using <b className="font-medium">{PROVIDER_LABELS[saved.provider]}</b> with{" "}
        <b className="font-medium break-all">{saved.model}</b>. Key ending in {saved.key.slice(-4)}.
      </p>
      <Button
        variant="outline"
        onClick={() => {
          clear();
          toast.success("The key was removed from this browser");
        }}
      >
        Remove key
      </Button>
    </div>
  ) : (
    <AddKey onSave={save} />
  );
}

function AddKey({ onSave }: { onSave: ReturnType<typeof useAiKey.getState>["save"] }) {
  const [provider, setProvider] = useState<AiProvider>("openai");
  const [key, setKey] = useState("");
  const [model, setModel] = useState("");
  const check = useMutation({ mutationFn: () => listModels(provider, key.trim()) });
  const models = check.data;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!models) return check.mutate();
    onSave({ provider, key: key.trim(), model });
    toast.success("The key was saved in this browser");
  }

  function startOver(change: () => void) {
    change();
    check.reset();
    setModel("");
  }

  const problem = check.error;
  return (
    <form onSubmit={submit} className="flex flex-col gap-5" autoComplete="off">
      <FormField id="provider" label="Provider">
        {(field) => (
          <NativeSelect
            {...field}
            value={provider}
            onChange={(event) => startOver(() => setProvider(event.target.value as AiProvider))}
          >
            {AI_PROVIDERS.map((name) => (
              <NativeSelectOption key={name} value={name}>
                {PROVIDER_LABELS[name]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </FormField>
      <FormField
        id="ai-key"
        label="Key"
        hint={models && "This key works. Choose a model."}
        error={
          problem ? (problem instanceof AiError ? problem.message : "Could not check this key. Try again.") : undefined
        }
      >
        {(field) => (
          <Input
            {...field}
            type="password"
            required
            autoComplete="off"
            spellCheck={false}
            value={key}
            onChange={(event) => startOver(() => setKey(event.target.value))}
          />
        )}
      </FormField>
      {models && (
        <FormField id="model" label="Model">
          {(field) => (
            <NativeSelect {...field} required value={model} onChange={(event) => setModel(event.target.value)}>
              <NativeSelectOption value="">Choose a model</NativeSelectOption>
              {models.map((name) => (
                <NativeSelectOption key={name} value={name}>
                  {name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>
      )}
      <Button className="self-start" disabled={check.isPending || !key.trim() || (models && !model)}>
        {check.isPending ? "Checking" : models ? "Save key" : "Check key"}
      </Button>
    </form>
  );
}
