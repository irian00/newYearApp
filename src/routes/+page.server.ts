import { fail } from '@sveltejs/kit';
import { prisma } from '$lib/server/prisma';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const goals = await prisma.goal.findMany({
		orderBy: { createdAt: 'desc' }
	});

	return { goals };
};

const parseId = (value: FormDataEntryValue | null) => {
	if (!value) return null;
	const id = Number(value);
	return Number.isInteger(id) && id > 0 ? id : null;
};

export const actions: Actions = {
	create: async ({ request }) => {
		const data = await request.formData();
		const content = data.get('content');

		if (typeof content !== 'string' || !content.trim()) {
			return fail(400, { message: 'Content is required.' });
		}

		await prisma.goal.create({
			data: {
				content: content.trim()
			}
		});
	},
	rename: async ({ request }) => {
		const data = await request.formData();
		const id = parseId(data.get('id'));
		const content = data.get('content');

		if (!id || typeof content !== 'string' || !content.trim()) {
			return fail(400, { message: 'Invalid data.' });
		}

		const result = await prisma.goal.updateMany({
			where: { id },
			data: { content: content.trim() }
		});

		if (result.count === 0) {
			return fail(404, { message: 'Goal not found.' });
		}
	},
	cheer: async ({ request }) => {
		const data = await request.formData();
		const id = parseId(data.get('id'));

		if (!id) {
			return fail(400, { message: 'Invalid goal.' });
		}

		const result = await prisma.goal.updateMany({
			where: { id },
			data: {
				cheers: { increment: 1 }
			}
		});

		if (result.count === 0) {
			return fail(404, { message: 'Goal not found.' });
		}
	},
	delete: async ({ request }) => {
		const data = await request.formData();
		const id = parseId(data.get('id'));

		if (!id) {
			return fail(400, { message: 'Invalid goal.' });
		}

		const result = await prisma.goal.deleteMany({
			where: { id }
		});

		if (result.count === 0) {
			return fail(404, { message: 'Goal not found.' });
		}
	}
};
