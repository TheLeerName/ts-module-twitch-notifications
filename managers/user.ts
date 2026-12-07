import Module from "../index.js";
import { UserState, type UserStateSave } from "../states/user.js";
import type { UsersSearchResult, UsersSearchResults } from "../../twitch/index.js";
import { Helix } from "twitch.ts";

export type UserStateManagerSave = UserStateSave[];
export class UserStateManager extends Map<string, UserState> {
	registerTwitchCallbacks() {
		Module.twitch
			.prependOnceListener("afterFirstTokenValidation", () => this.afterFirstTokenValidation());
			/*.ws
				.on("revocation", message => this.onRevocation(message));*/
	}

	get parent() {
		return Module.twitch.users;
	}

	/** **NOTE:** this method will set {@link Module.data.needsSave} to `true` */
	getOrCreate(user_id: string) {
		let state = this.get(user_id);
		if (state != null) return state;

		state = new UserState(user_id);
		this.set(state.id, state);
		Module.data.needsSave = true;
		return state;
	}

	async fetchFromUsersSearchResult(result: UsersSearchResult) {
		const parentState = await result.fetchUser();
		return this.getOrCreate(parentState.id);
	}

	fromJSON(json: UserStateManagerSave) {
		for (const entry of json) {
			const state = new UserState(entry.id);
			state.fromJSON(entry);
			this.set(entry.id, state);
		}
	}
	toJSON(): UserStateManagerSave {
		return Array.from(this.values()).map(g => g.toJSON());
	}

	protected async afterFirstTokenValidation() {
		/*await this.parent.fetch(Array.from(this.keys()), true);
		for (const state of this.values()) {
			if (state.parent.isUnavailable()) continue;

			await state.subscribeAll(true);
		}*/
	}
}