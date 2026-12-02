/**
 * <remove-connection-button :user-id="..." :name="..." @removed="reload()">
 * Removes a family member / caregiver / senior connection after confirming.
 */
Vue.component("remove-connection-button", {
  props: { userId: { type: Number, required: true }, name: { type: String, default: "" } },
  data: function () { return { busy: false }; },
  methods: {
    async remove() {
      if (!confirm("Remove " + (this.name || "this person") + " from your connections? They will no longer see your reminders, health check or messages.")) return;
      this.busy = true;
      try {
        const res = await fetch("/api/v1/relationship/connected/" + this.userId, {
          method: "DELETE",
          headers: { Authorization: "Bearer " + sessionStorage.getItem("token") },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Couldn't remove the connection.");
        this.$emit("removed", this.userId);
      } catch (e) {
        alert(e.message || "Couldn't remove the connection.");
      } finally {
        this.busy = false;
      }
    },
  },
  template: `
    <button type="button" class="btn btn-outline-danger btn-sm" :disabled="busy" @click="remove" :aria-label="'Remove ' + name">
      <i class="fas fa-user-minus"></i>{{ busy ? "Removing..." : "Remove" }}
    </button>
  `,
});
