// src/hooks/useDeleteItem.js
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { vaultApi } from "@/api/vaultApi";

/**
 * Deletes a vault item ({ id }) and refreshes the affected queries.
 */
export function useDeleteItem(options = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id }) => vaultApi.deleteItem(id),
    ...options,
    onSuccess: (data, variables, ...rest) => {
      queryClient.invalidateQueries({ queryKey: ["items"] });
      queryClient.removeQueries({ queryKey: ["item", variables.id] });
      options.onSuccess?.(data, variables, ...rest);
    },
  });
}

export default useDeleteItem;
