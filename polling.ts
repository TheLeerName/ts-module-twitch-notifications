import Module from "./index.js";
import type { UserState } from "./states/user.js";
//import type { StreamGettingVOD, StreamLive } from "./stream.js";

export default class Polling {
	running = false;
	delay = 5000;

	runOrStop() {
		const users = this.getUsers();
		if (users.length > 0) this.run(users);
		else this.stop();
	}

	run(users?: UserState[]) {
		if (this.running) return;
		this.running = true;
		setTimeout(() => this.poll(users), this.delay);
	}

	stop() {
		if (!this.running) return;
		this.running = false;
	}

	protected getUsers() {
		return Array.from(Module.users.values()).filter(c => c.parent.isCached() && c.stream.isCached() && c.stream.live);
	}

	protected async poll(users?: UserState[]) {
		if (!this.running) return;

		users ??= this.getUsers();

		// TODO: updateFromRequest for all channels in one axios request
		for (const user of users) {

		}
		/*for (const channel of Module.channels.values()) {
			if (!channel.enabled) continue;
			if (channel.stream.isLive()) {
				const changedEntries = await channel.stream.updateFromRequest();
				Module.emit("progress", channel as Channel<StreamLive>);
				if (changedEntries.length > 0) {
					Module.emit("progress_changed_entries", channel as Channel<StreamLive>, changedEntries);
					save = true;
				}
			}
			else if (channel.stream.isGettingVOD()) {
				const data = await channel.stream.getVODFromRequest();
				if (data != null) {
					Module.emit("vod_found", channel as Channel<StreamGettingVOD>, data.url);
					channel.stream.setOffline();
				}
				else
					channel.stream.triesToGet--;

				if (channel.stream.triesToGet < 1)
					Module.emit("vod_no_more_tries", channel as Channel<StreamGettingVOD>);
				save = true;
			}
		}
		if (save)
			Module.data.save();*/

		setTimeout(() => this.poll(), this.delay);
	}
}